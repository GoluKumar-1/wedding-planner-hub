import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Plus, Trash2, Edit2, Users, UserCheck, UserX, Clock, UtensilsCrossed, Download } from 'lucide-react';

interface Guest {
  id: string;
  guest_list_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  rsvp_status: string | null;
  plus_ones: number | null;
  dietary_requirements: string | null;
  meal_preference: string | null;
  notes: string | null;
}

interface GuestListType {
  id: string;
  user_id: string;
  event_name: string;
  event_date: string | null;
}

const RSVP_COLORS: Record<string, string> = {
  confirmed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  declined: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
  maybe: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
};

const MEAL_OPTIONS = [
  { value: 'no_preference', label: 'No Preference' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'non_vegetarian', label: 'Non-Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'jain', label: 'Jain' },
  { value: 'halal', label: 'Halal' },
];

export default function GuestList() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [guestList, setGuestList] = useState<GuestListType | null>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null);
  const [listDialogOpen, setListDialogOpen] = useState(false);
  const [listForm, setListForm] = useState({ event_name: 'My Wedding', event_date: '' });
  const [form, setForm] = useState({
    name: '', email: '', phone: '', rsvp_status: 'pending',
    plus_ones: 0, dietary_requirements: '', meal_preference: 'no_preference', notes: '',
  });

  useEffect(() => {
    if (!authLoading && !user) navigate('/auth');
    if (user) fetchGuestList();
  }, [user, authLoading]);

  const fetchGuestList = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('guest_lists')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1);

    if (data && data.length > 0) {
      setGuestList(data[0]);
      await fetchGuests(data[0].id);
    }
    setLoading(false);
  };

  const fetchGuests = async (listId: string) => {
    const { data } = await supabase
      .from('guests')
      .select('*')
      .eq('guest_list_id', listId)
      .order('name');

    if (data) setGuests(data as Guest[]);
  };

  const createGuestList = async () => {
    if (!user) return;
    const { data, error } = await supabase.from('guest_lists').insert({
      user_id: user.id,
      event_name: listForm.event_name,
      event_date: listForm.event_date || null,
    }).select().single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return;
    }
    setGuestList(data);
    setListDialogOpen(false);
    toast({ title: 'Guest list created!' });
  };

  const saveGuest = async () => {
    if (!guestList) return;
    const payload = {
      guest_list_id: guestList.id,
      name: form.name,
      email: form.email || null,
      phone: form.phone || null,
      rsvp_status: form.rsvp_status,
      plus_ones: form.plus_ones,
      dietary_requirements: form.dietary_requirements || null,
      meal_preference: form.meal_preference,
      notes: form.notes || null,
    };

    let error;
    if (editingGuest) {
      ({ error } = await supabase.from('guests').update(payload).eq('id', editingGuest.id));
    } else {
      ({ error } = await supabase.from('guests').insert(payload));
    }

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
      return;
    }
    toast({ title: editingGuest ? 'Guest updated' : 'Guest added' });
    setDialogOpen(false);
    fetchGuests(guestList.id);
  };

  const deleteGuest = async (id: string) => {
    await supabase.from('guests').delete().eq('id', id);
    if (guestList) fetchGuests(guestList.id);
    toast({ title: 'Guest removed' });
  };

  const openAdd = () => {
    setEditingGuest(null);
    setForm({ name: '', email: '', phone: '', rsvp_status: 'pending', plus_ones: 0, dietary_requirements: '', meal_preference: 'no_preference', notes: '' });
    setDialogOpen(true);
  };

  const openEdit = (g: Guest) => {
    setEditingGuest(g);
    setForm({
      name: g.name, email: g.email || '', phone: g.phone || '',
      rsvp_status: g.rsvp_status || 'pending', plus_ones: g.plus_ones || 0,
      dietary_requirements: g.dietary_requirements || '',
      meal_preference: g.meal_preference || 'no_preference', notes: g.notes || '',
    });
    setDialogOpen(true);
  };

  const exportCSV = () => {
    const headers = 'Name,Email,Phone,RSVP,Plus Ones,Meal Preference,Dietary Requirements,Notes\n';
    const rows = guests.map(g =>
      `"${g.name}","${g.email || ''}","${g.phone || ''}","${g.rsvp_status}",${g.plus_ones || 0},"${g.meal_preference || ''}","${g.dietary_requirements || ''}","${g.notes || ''}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'guest-list.csv'; a.click();
  };

  const stats = {
    total: guests.length,
    confirmed: guests.filter(g => g.rsvp_status === 'confirmed').length,
    declined: guests.filter(g => g.rsvp_status === 'declined').length,
    pending: guests.filter(g => g.rsvp_status === 'pending').length,
    totalWithPlusOnes: guests.reduce((s, g) => s + 1 + (g.plus_ones || 0), 0),
  };

  const mealStats = MEAL_OPTIONS.map(m => ({
    ...m,
    count: guests.filter(g => (g.meal_preference || 'no_preference') === m.value).length,
  }));

  if (authLoading || loading) {
    return <Layout><div className="flex items-center justify-center min-h-[400px]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></Layout>;
  }

  if (!guestList) {
    return (
      <Layout>
        <div className="container py-16 text-center">
          <Users className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-3xl font-bold mb-2">Wedding Guest List</h1>
          <p className="text-muted-foreground mb-6">Create a guest list to start tracking RSVPs and meal preferences.</p>
          <Button size="lg" onClick={() => setListDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Create Guest List
          </Button>

          <Dialog open={listDialogOpen} onOpenChange={setListDialogOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Guest List</DialogTitle><DialogDescription>Set up your wedding guest list.</DialogDescription></DialogHeader>
              <div className="space-y-4">
                <div><Label>Event Name</Label><Input value={listForm.event_name} onChange={e => setListForm(f => ({ ...f, event_name: e.target.value }))} /></div>
                <div><Label>Event Date</Label><Input type="date" value={listForm.event_date} onChange={e => setListForm(f => ({ ...f, event_date: e.target.value }))} /></div>
              </div>
              <DialogFooter>
                <Button onClick={createGuestList} disabled={!listForm.event_name}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">{guestList.event_name}</h1>
            {guestList.event_date && <p className="text-muted-foreground">Event Date: {new Date(guestList.event_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4 mr-2" /> Export CSV</Button>
            <Button onClick={openAdd}><Plus className="h-4 w-4 mr-2" /> Add Guest</Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card><CardContent className="p-4 text-center"><Users className="h-5 w-5 mx-auto text-primary mb-1" /><p className="text-2xl font-bold">{stats.totalWithPlusOnes}</p><p className="text-xs text-muted-foreground">Total Guests</p></CardContent></Card>
          <Card><CardContent className="p-4 text-center"><UserCheck className="h-5 w-5 mx-auto text-green-600 mb-1" /><p className="text-2xl font-bold">{stats.confirmed}</p><p className="text-xs text-muted-foreground">Confirmed</p></CardContent></Card>
          <Card><CardContent className="p-4 text-center"><UserX className="h-5 w-5 mx-auto text-red-600 mb-1" /><p className="text-2xl font-bold">{stats.declined}</p><p className="text-xs text-muted-foreground">Declined</p></CardContent></Card>
          <Card><CardContent className="p-4 text-center"><Clock className="h-5 w-5 mx-auto text-yellow-600 mb-1" /><p className="text-2xl font-bold">{stats.pending}</p><p className="text-xs text-muted-foreground">Pending</p></CardContent></Card>
          <Card><CardContent className="p-4 text-center"><UtensilsCrossed className="h-5 w-5 mx-auto text-accent mb-1" /><p className="text-2xl font-bold">{stats.total}</p><p className="text-xs text-muted-foreground">Invitations</p></CardContent></Card>
        </div>

        {/* Meal Preferences Summary */}
        <Card>
          <CardHeader><CardTitle className="text-lg">Meal Preferences</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {mealStats.filter(m => m.count > 0).map(m => (
                <Badge key={m.value} variant="secondary" className="text-sm px-3 py-1">
                  {m.label}: {m.count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Guest List */}
        <Tabs defaultValue="all">
          <TabsList>
            <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
            <TabsTrigger value="confirmed">Confirmed ({stats.confirmed})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({stats.pending})</TabsTrigger>
            <TabsTrigger value="declined">Declined ({stats.declined})</TabsTrigger>
          </TabsList>

          {['all', 'confirmed', 'pending', 'declined'].map(tab => (
            <TabsContent key={tab} value={tab}>
              {guests.filter(g => tab === 'all' || g.rsvp_status === tab).length === 0 ? (
                <Card><CardContent className="py-8 text-center text-muted-foreground">No guests in this category.</CardContent></Card>
              ) : (
                <div className="space-y-2">
                  {guests.filter(g => tab === 'all' || g.rsvp_status === tab).map(g => (
                    <Card key={g.id}>
                      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">{g.name}</span>
                            <Badge className={RSVP_COLORS[g.rsvp_status || 'pending']}>{g.rsvp_status || 'pending'}</Badge>
                            {(g.plus_ones || 0) > 0 && <Badge variant="outline">+{g.plus_ones}</Badge>}
                            {g.meal_preference && g.meal_preference !== 'no_preference' && (
                              <Badge variant="secondary">{MEAL_OPTIONS.find(m => m.value === g.meal_preference)?.label}</Badge>
                            )}
                          </div>
                          <div className="flex gap-4 mt-1 text-sm text-muted-foreground">
                            {g.email && <span>{g.email}</span>}
                            {g.phone && <span>{g.phone}</span>}
                            {g.dietary_requirements && <span>Diet: {g.dietary_requirements}</span>}
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button size="icon" variant="ghost" onClick={() => openEdit(g)}><Edit2 className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => deleteGuest(g.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {/* Add/Edit Guest Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editingGuest ? 'Edit Guest' : 'Add Guest'}</DialogTitle><DialogDescription>Fill in the guest details below.</DialogDescription></DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2"><Label>Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div><Label>Email</Label><Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
            <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
            <div>
              <Label>RSVP Status</Label>
              <Select value={form.rsvp_status} onValueChange={v => setForm(f => ({ ...f, rsvp_status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="declined">Declined</SelectItem>
                  <SelectItem value="maybe">Maybe</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Plus Ones</Label><Input type="number" min={0} value={form.plus_ones} onChange={e => setForm(f => ({ ...f, plus_ones: parseInt(e.target.value) || 0 }))} /></div>
            <div>
              <Label>Meal Preference</Label>
              <Select value={form.meal_preference} onValueChange={v => setForm(f => ({ ...f, meal_preference: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MEAL_OPTIONS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Dietary Requirements</Label><Input value={form.dietary_requirements} onChange={e => setForm(f => ({ ...f, dietary_requirements: e.target.value }))} placeholder="Allergies, restrictions..." /></div>
            <div className="col-span-2"><Label>Notes</Label><Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={saveGuest} disabled={!form.name}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
