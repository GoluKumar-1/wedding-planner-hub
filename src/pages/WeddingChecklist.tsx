import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose, DialogDescription
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  Loader2, Plus, Trash2, Edit2, CheckCircle2, Clock, AlertTriangle,
  ListChecks, Calendar as CalendarIcon, Flag
} from 'lucide-react';

const checklistTable = () => supabase.from('checklist_items' as any);

const CHECKLIST_CATEGORIES = [
  '12+ Months Before', '9-11 Months Before', '6-8 Months Before',
  '4-5 Months Before', '2-3 Months Before', '1 Month Before',
  '2 Weeks Before', '1 Week Before', 'Wedding Day', 'After Wedding'
];

const PRIORITY_CONFIG = {
  high: { label: 'High', color: 'bg-destructive/10 text-destructive', icon: AlertTriangle },
  medium: { label: 'Medium', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', icon: Flag },
  low: { label: 'Low', color: 'bg-muted text-muted-foreground', icon: Clock },
};

const DEFAULT_TASKS = [
  { title: 'Set wedding date', category: '12+ Months Before', priority: 'high' },
  { title: 'Set overall budget', category: '12+ Months Before', priority: 'high' },
  { title: 'Create guest list', category: '12+ Months Before', priority: 'high' },
  { title: 'Book venue', category: '12+ Months Before', priority: 'high' },
  { title: 'Hire photographer', category: '9-11 Months Before', priority: 'high' },
  { title: 'Book caterer', category: '9-11 Months Before', priority: 'high' },
  { title: 'Choose wedding party', category: '9-11 Months Before', priority: 'medium' },
  { title: 'Shop for wedding attire', category: '9-11 Months Before', priority: 'medium' },
  { title: 'Book music/DJ', category: '6-8 Months Before', priority: 'medium' },
  { title: 'Order invitations', category: '6-8 Months Before', priority: 'medium' },
  { title: 'Book decorator', category: '6-8 Months Before', priority: 'medium' },
  { title: 'Hire makeup artist', category: '4-5 Months Before', priority: 'medium' },
  { title: 'Plan honeymoon', category: '4-5 Months Before', priority: 'low' },
  { title: 'Buy jewellery', category: '4-5 Months Before', priority: 'medium' },
  { title: 'Send invitations', category: '2-3 Months Before', priority: 'high' },
  { title: 'Arrange transport', category: '2-3 Months Before', priority: 'medium' },
  { title: 'Final dress fitting', category: '1 Month Before', priority: 'high' },
  { title: 'Confirm all vendors', category: '2 Weeks Before', priority: 'high' },
  { title: 'Finalize seating chart', category: '1 Week Before', priority: 'medium' },
  { title: 'Pack for honeymoon', category: '1 Week Before', priority: 'low' },
  { title: 'Enjoy your day! 🎉', category: 'Wedding Day', priority: 'high' },
  { title: 'Send thank you cards', category: 'After Wedding', priority: 'medium' },
];

interface ChecklistItem {
  id: string;
  user_id: string;
  title: string;
  category: string;
  due_date: string | null;
  is_completed: boolean;
  priority: string;
  notes: string | null;
  created_at: string;
}

export default function WeddingChecklist() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formPriority, setFormPriority] = useState('medium');
  const [formDueDate, setFormDueDate] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate('/auth');
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (user) fetchItems();
  }, [user]);

  const fetchItems = async () => {
    const { data, error } = await checklistTable()
      .select('*')
      .order('created_at', { ascending: true });
    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to load checklist.' });
    } else {
      setItems((data as unknown as ChecklistItem[]) || []);
    }
    setLoading(false);
  };

  const loadTemplate = async () => {
    if (!user) return;
    setLoadingTemplate(true);
    const rows = DEFAULT_TASKS.map(t => ({
      user_id: user.id,
      title: t.title,
      category: t.category,
      priority: t.priority,
    }));
    const { error } = await checklistTable().insert(rows);
    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to load template.' });
    } else {
      toast({ title: 'Template Loaded!', description: '22 wedding tasks added to your checklist.' });
      fetchItems();
    }
    setLoadingTemplate(false);
  };

  const resetForm = () => {
    setFormTitle('');
    setFormCategory('');
    setFormPriority('medium');
    setFormDueDate('');
    setFormNotes('');
    setEditingItem(null);
  };

  const openEdit = (item: ChecklistItem) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormPriority(item.priority);
    setFormDueDate(item.due_date || '');
    setFormNotes(item.notes || '');
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formTitle || !formCategory) {
      toast({ variant: 'destructive', title: 'Missing fields', description: 'Title and category are required.' });
      return;
    }
    setSaving(true);
    const payload = {
      user_id: user!.id,
      title: formTitle.trim(),
      category: formCategory,
      priority: formPriority,
      due_date: formDueDate || null,
      notes: formNotes.trim() || null,
    };

    if (editingItem) {
      await checklistTable().update(payload).eq('id', editingItem.id);
      toast({ title: 'Updated!' });
    } else {
      await checklistTable().insert(payload);
      toast({ title: 'Added!' });
    }
    setSaving(false);
    setDialogOpen(false);
    resetForm();
    fetchItems();
  };

  const handleDelete = async (id: string) => {
    await checklistTable().delete().eq('id', id);
    toast({ title: 'Deleted' });
    fetchItems();
  };

  const toggleComplete = async (item: ChecklistItem) => {
    await checklistTable().update({ is_completed: !item.is_completed }).eq('id', item.id);
    fetchItems();
  };

  const stats = useMemo(() => {
    const total = items.length;
    const completed = items.filter(i => i.is_completed).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, remaining: total - completed, pct };
  }, [items]);

  const filteredItems = activeFilter === 'all'
    ? items
    : activeFilter === 'pending'
      ? items.filter(i => !i.is_completed)
      : activeFilter === 'done'
        ? items.filter(i => i.is_completed)
        : items.filter(i => i.category === activeFilter);

  const groupedItems = useMemo(() => {
    const groups: Record<string, ChecklistItem[]> = {};
    filteredItems.forEach(item => {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    });
    return groups;
  }, [filteredItems]);

  if (authLoading || loading) {
    return <Layout><div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div></Layout>;
  }

  return (
    <Layout>
      <div className="min-h-screen bg-muted/30 page-transition">
        <div className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground py-10 animate-fade-in">
          <div className="container mx-auto px-4">
            <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
              <ListChecks className="h-8 w-8" /> Wedding Checklist
            </h1>
            <p className="text-primary-foreground/80 mt-2 max-w-xl">
              Stay organized with a step-by-step timeline of everything you need before the big day.
            </p>
          </div>
        </div>

        <div className="container mx-auto px-4 py-8 space-y-8">
          {/* Progress */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/10"><ListChecks className="h-6 w-6 text-primary" /></div>
                <div><p className="text-xs text-muted-foreground">Total Tasks</p><p className="text-lg font-bold">{stats.total}</p></div>
              </CardContent>
            </Card>
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-full bg-emerald-100 dark:bg-emerald-900/30"><CheckCircle2 className="h-6 w-6 text-emerald-600" /></div>
                <div><p className="text-xs text-muted-foreground">Completed</p><p className="text-lg font-bold">{stats.completed}</p></div>
              </CardContent>
            </Card>
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-full bg-amber-100 dark:bg-amber-900/30"><Clock className="h-6 w-6 text-amber-600" /></div>
                <div><p className="text-xs text-muted-foreground">Remaining</p><p className="text-lg font-bold">{stats.remaining}</p></div>
              </CardContent>
            </Card>
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/10"><CalendarIcon className="h-6 w-6 text-primary" /></div>
                <div><p className="text-xs text-muted-foreground">Progress</p><p className="text-lg font-bold">{stats.pct}%</p></div>
              </CardContent>
            </Card>
          </div>

          {stats.total > 0 && (
            <Card><CardContent className="p-5">
              <div className="flex justify-between mb-2 text-sm">
                <span className="text-muted-foreground">Completion Progress</span>
                <span className="font-medium">{stats.pct}%</span>
              </div>
              <Progress value={stats.pct} className="h-3" />
            </CardContent></Card>
          )}

          {/* Actions & Filter */}
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <Tabs value={activeFilter} onValueChange={setActiveFilter}>
              <TabsList className="flex-wrap h-auto gap-1">
                <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                <TabsTrigger value="pending" className="text-xs">Pending</TabsTrigger>
                <TabsTrigger value="done" className="text-xs">Done</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex gap-2">
              {items.length === 0 && (
                <Button variant="outline" onClick={loadTemplate} disabled={loadingTemplate}>
                  {loadingTemplate && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                  Load Template
                </Button>
              )}
              <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
                <DialogTrigger asChild>
                  <Button onClick={() => { resetForm(); setDialogOpen(true); }} className="gap-2">
                    <Plus className="h-4 w-4" /> Add Task
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>{editingItem ? 'Edit' : 'Add'} Task</DialogTitle>
                    <DialogDescription>Fill in the details for your wedding task.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="space-y-2">
                      <Label>Task Title</Label>
                      <Input value={formTitle} onChange={e => setFormTitle(e.target.value)} placeholder="e.g. Book venue" maxLength={150} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Timeline</Label>
                        <Select value={formCategory} onValueChange={setFormCategory}>
                          <SelectTrigger><SelectValue placeholder="Select timeline" /></SelectTrigger>
                          <SelectContent>
                            {CHECKLIST_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Priority</Label>
                        <Select value={formPriority} onValueChange={setFormPriority}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="high">🔴 High</SelectItem>
                            <SelectItem value="medium">🟡 Medium</SelectItem>
                            <SelectItem value="low">🟢 Low</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Due Date (optional)</Label>
                      <Input type="date" value={formDueDate} onChange={e => setFormDueDate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label>Notes (optional)</Label>
                      <Textarea value={formNotes} onChange={e => setFormNotes(e.target.value)} maxLength={500} />
                    </div>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                    <Button onClick={handleSave} disabled={saving}>
                      {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                      {editingItem ? 'Update' : 'Add'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Grouped Items */}
          {Object.keys(groupedItems).length === 0 ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">
              <ListChecks className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No tasks yet. Add one or load the wedding template!</p>
            </CardContent></Card>
          ) : (
            Object.entries(groupedItems).map(([category, catItems]) => (
              <Card key={category}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center justify-between">
                    <span>{category}</span>
                    <Badge variant="outline">{catItems.filter(i => i.is_completed).length}/{catItems.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {catItems.map(item => {
                    const pConfig = PRIORITY_CONFIG[item.priority as keyof typeof PRIORITY_CONFIG] || PRIORITY_CONFIG.medium;
                    return (
                      <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:shadow-sm transition-shadow">
                        <Checkbox checked={item.is_completed} onCheckedChange={() => toggleComplete(item)} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`font-medium text-sm ${item.is_completed ? 'line-through text-muted-foreground' : ''}`}>{item.title}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${pConfig.color}`}>{pConfig.label}</span>
                          </div>
                          {item.due_date && (
                            <p className="text-xs text-muted-foreground mt-0.5">Due: {new Date(item.due_date).toLocaleDateString()}</p>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(item)}><Edit2 className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(item.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
