import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { Layout } from '@/components/layout/Layout';
import { Card } from '@/components/ui/card';
import { ConversationList } from '@/components/chat/ConversationList';
import { ChatWindow } from '@/components/chat/ChatWindow';
import { useAuth } from '@/hooks/useAuth';
import { useMessages, useConversation, Conversation } from '@/hooks/useMessages';

export default function Messages() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  
  const { conversations, conversationsLoading } = useMessages();
  
  const { 
    messages, 
    isLoading: messagesLoading, 
    sendMessage, 
    isSending 
  } = useConversation(
    selectedConversation?.participantId || '', 
    selectedConversation?.vendorId
  );

  // Handle redirect if not logged in
  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  // Handle URL params for direct message links
  useEffect(() => {
    const vendorId = searchParams.get('vendor');
    const userId = searchParams.get('user');
    
    if (vendorId && userId && conversations.length > 0) {
      const existing = conversations.find(
        c => c.vendorId === vendorId && c.participantId === userId
      );
      if (existing) {
        setSelectedConversation(existing);
      }
    }
  }, [searchParams, conversations]);

  // Auto-select first conversation on desktop
  useEffect(() => {
    if (!selectedConversation && conversations.length > 0 && window.innerWidth >= 768) {
      setSelectedConversation(conversations[0]);
    }
  }, [conversations, selectedConversation]);

  if (loading) {
    return (
      <Layout>
        <div className="container py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <Layout>
      <div className="container py-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-lg bg-primary/10">
            <MessageCircle className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Messages</h1>
            <p className="text-muted-foreground">Chat with vendors and customers</p>
          </div>
        </div>

        <Card className="h-[calc(100vh-250px)] min-h-[500px] overflow-hidden">
          <div className="grid md:grid-cols-[320px_1fr] h-full">
            {/* Conversation List */}
            <div className={`border-r ${selectedConversation ? 'hidden md:block' : ''}`}>
              <div className="p-4 border-b">
                <h2 className="font-semibold">Conversations</h2>
              </div>
              <div className="h-[calc(100%-57px)]">
                <ConversationList
                  conversations={conversations}
                  isLoading={conversationsLoading}
                  selectedId={selectedConversation?.id || null}
                  onSelect={setSelectedConversation}
                />
              </div>
            </div>

            {/* Chat Window */}
            <div className={`${!selectedConversation ? 'hidden md:flex' : ''} flex-col`}>
              {selectedConversation ? (
                <>
                  {/* Mobile back button */}
                  <div className="md:hidden p-2 border-b">
                    <button
                      onClick={() => setSelectedConversation(null)}
                      className="text-sm text-primary hover:underline"
                    >
                      ← Back to conversations
                    </button>
                  </div>
                  <div className="flex-1">
                    <ChatWindow
                      messages={messages}
                      isLoading={messagesLoading}
                      onSendMessage={sendMessage}
                      isSending={isSending}
                      partnerName={selectedConversation.participantName}
                      vendorName={selectedConversation.vendorName}
                    />
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
                  <MessageCircle className="h-16 w-16 mb-4 opacity-50" />
                  <p className="text-lg font-medium">Select a conversation</p>
                  <p className="text-sm">Choose from your existing chats or start a new one</p>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </Layout>
  );
}
