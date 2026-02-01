import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { RealtimeChannel } from '@supabase/supabase-js';

export interface Message {
  id: string;
  content: string;
  sender_id: string;
  receiver_id: string;
  vendor_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Conversation {
  id: string;
  participantId: string;
  participantName: string;
  vendorId: string | null;
  vendorName: string | null;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
}

export function useMessages() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch all conversations (grouped by unique sender/receiver pairs)
  const { data: conversations, isLoading: conversationsLoading } = useQuery({
    queryKey: ['conversations', user?.id],
    queryFn: async () => {
      if (!user) return [];

      const { data: messages, error } = await supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Group messages by conversation partner
      const conversationMap = new Map<string, Conversation>();

      for (const msg of messages || []) {
        const partnerId = msg.sender_id === user.id ? msg.receiver_id : msg.sender_id;
        const key = msg.vendor_id ? `${partnerId}-${msg.vendor_id}` : partnerId;

        if (!conversationMap.has(key)) {
          conversationMap.set(key, {
            id: key,
            participantId: partnerId,
            participantName: '', // Will be enriched
            vendorId: msg.vendor_id,
            vendorName: null,
            lastMessage: msg.content,
            lastMessageTime: msg.created_at,
            unreadCount: 0,
          });
        }

        const conv = conversationMap.get(key)!;
        if (!msg.is_read && msg.receiver_id === user.id) {
          conv.unreadCount++;
        }
      }

      // Enrich with profile and vendor names
      const conversationList = Array.from(conversationMap.values());
      
      // Get unique participant IDs
      const participantIds = [...new Set(conversationList.map(c => c.participantId))];
      const vendorIds = [...new Set(conversationList.filter(c => c.vendorId).map(c => c.vendorId!))];

      // Fetch profiles
      if (participantIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', participantIds);

        const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
        
        conversationList.forEach(conv => {
          conv.participantName = profileMap.get(conv.participantId) || 'Unknown User';
        });
      }

      // Fetch vendor names
      if (vendorIds.length > 0) {
        const { data: vendors } = await supabase
          .from('vendors')
          .select('id, business_name')
          .in('id', vendorIds);

        const vendorMap = new Map(vendors?.map(v => [v.id, v.business_name]) || []);
        
        conversationList.forEach(conv => {
          if (conv.vendorId) {
            conv.vendorName = vendorMap.get(conv.vendorId) || null;
          }
        });
      }

      return conversationList;
    },
    enabled: !!user,
  });

  return {
    conversations: conversations || [],
    conversationsLoading,
  };
}

export function useConversation(partnerId: string, vendorId?: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);

  const queryKey = ['messages', user?.id, partnerId, vendorId];

  // Fetch messages for this conversation
  const { data: messages, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!user || !partnerId) return [];

      let query = supabase
        .from('messages')
        .select('*')
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${user.id})`
        )
        .order('created_at', { ascending: true });

      if (vendorId) {
        query = query.eq('vendor_id', vendorId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Message[];
    },
    enabled: !!user && !!partnerId,
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!user || !partnerId) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('messages')
        .insert({
          content,
          sender_id: user.id,
          receiver_id: partnerId,
          vendor_id: vendorId || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (newMessage) => {
      queryClient.setQueryData<Message[]>(queryKey, (old) => 
        old ? [...old, newMessage] : [newMessage]
      );
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  // Mark messages as read
  const markAsReadMutation = useMutation({
    mutationFn: async () => {
      if (!user || !partnerId) return;

      const { error } = await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('sender_id', partnerId)
        .eq('receiver_id', user.id)
        .eq('is_read', false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });

  // Set up realtime subscription
  useEffect(() => {
    if (!user || !partnerId) return;

    const channelName = `messages-${[user.id, partnerId].sort().join('-')}${vendorId ? `-${vendorId}` : ''}`;
    
    const newChannel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const newMessage = payload.new as Message;
          
          // Only add if it's part of this conversation
          const isRelevant = 
            (newMessage.sender_id === user.id && newMessage.receiver_id === partnerId) ||
            (newMessage.sender_id === partnerId && newMessage.receiver_id === user.id);
          
          if (vendorId && newMessage.vendor_id !== vendorId) return;
          if (!isRelevant) return;

          queryClient.setQueryData<Message[]>(queryKey, (old) => {
            if (!old) return [newMessage];
            // Avoid duplicates
            if (old.some(m => m.id === newMessage.id)) return old;
            return [...old, newMessage];
          });

          // Mark as read if we received it
          if (newMessage.receiver_id === user.id) {
            markAsReadMutation.mutate();
          }
        }
      )
      .subscribe();

    setChannel(newChannel);

    return () => {
      supabase.removeChannel(newChannel);
    };
  }, [user?.id, partnerId, vendorId]);

  // Mark as read on mount
  useEffect(() => {
    if (messages && messages.length > 0) {
      markAsReadMutation.mutate();
    }
  }, [partnerId, messages?.length]);

  const sendMessage = useCallback((content: string) => {
    sendMessageMutation.mutate(content);
  }, [sendMessageMutation]);

  return {
    messages: messages || [],
    isLoading,
    sendMessage,
    isSending: sendMessageMutation.isPending,
  };
}
