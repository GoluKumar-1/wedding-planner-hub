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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose, DialogDescription
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  Loader2, Plus, Trash2, Edit2, DollarSign, TrendingUp, PieChart,
  CheckCircle2, AlertCircle, Wallet, Target, IndianRupee, Download, FileSpreadsheet, Sparkles
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const CATEGORIES = [
  { name: 'Venue', icon: '🏛️', color: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  { name: 'Catering', icon: '🍽️', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  { name: 'Photography', icon: '📸', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  { name: 'Decoration', icon: '🌸', color: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300' },
  { name: 'Music & DJ', icon: '🎵', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
  { name: 'Clothing', icon: '👗', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  { name: 'Jewellery', icon: '💍', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' },
  { name: 'Makeup & Hair', icon: '💄', color: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-900/30 dark:text-fuchsia-300' },
  { name: 'Invitations', icon: '💌', color: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300' },
  { name: 'Transport', icon: '🚗', color: 'bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-300' },
  { name: 'Gifts & Favors', icon: '🎁', color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
  { name: 'Miscellaneous', icon: '📋', color: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300' },
];

// Table not yet in generated types, so we cast queries
const budgetTable = () => supabase.from('budget_items' as any);

interface BudgetItem {
  id: string;
  user_id: string;
  category: string;
  item_name: string;
  estimated_cost: number;
  actual_cost: number;
  is_paid: boolean;
  notes: string | null;
  created_at: string;
}

export default function BudgetPlanner() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [items, setItems] = useState<BudgetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);
  const [activeCategory, setActiveCategory] = useState('all');

  // Form state
  const [formCategory, setFormCategory] = useState('');
  const [formName, setFormName] = useState('');
  const [formEstimated, setFormEstimated] = useState('');
  const [formActual, setFormActual] = useState('');
  const [formPaid, setFormPaid] = useState(false);
  const [formNotes, setFormNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<any>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (user) fetchItems();
  }, [user]);

  const fetchItems = async () => {
    const { data, error } = await budgetTable()
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to load budget items.' });
    } else {
      setItems((data as unknown as BudgetItem[]) || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setFormCategory('');
    setFormName('');
    setFormEstimated('');
    setFormActual('');
    setFormPaid(false);
    setFormNotes('');
    setEditingItem(null);
  };

  const openAddDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditDialog = (item: BudgetItem) => {
    setEditingItem(item);
    setFormCategory(item.category);
    setFormName(item.item_name);
    setFormEstimated(String(item.estimated_cost));
    setFormActual(String(item.actual_cost));
    setFormPaid(item.is_paid);
    setFormNotes(item.notes || '');
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formCategory || !formName || !formEstimated) {
      toast({ variant: 'destructive', title: 'Missing fields', description: 'Please fill in category, item name, and estimated cost.' });
      return;
    }
    setSaving(true);

    const payload = {
      user_id: user!.id,
      category: formCategory,
      item_name: formName.trim(),
      estimated_cost: parseFloat(formEstimated) || 0,
      actual_cost: parseFloat(formActual) || 0,
      is_paid: formPaid,
      notes: formNotes.trim() || null,
    };

    if (editingItem) {
      const { error } = await budgetTable()
        .update(payload)
        .eq('id', editingItem.id);
      if (error) {
        toast({ variant: 'destructive', title: 'Error', description: 'Failed to update item.' });
      } else {
        toast({ title: 'Updated!', description: 'Budget item updated.' });
      }
    } else {
      const { error } = await budgetTable()
        .insert(payload);
      if (error) {
        toast({ variant: 'destructive', title: 'Error', description: 'Failed to add item.' });
      } else {
        toast({ title: 'Added!', description: 'Budget item added.' });
      }
    }

    setSaving(false);
    setDialogOpen(false);
    resetForm();
    fetchItems();
  };

  const handleDelete = async (id: string) => {
    const { error } = await budgetTable().delete().eq('id', id);
    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete item.' });
    } else {
      toast({ title: 'Deleted', description: 'Budget item removed.' });
      fetchItems();
    }
  };

  const togglePaid = async (item: BudgetItem) => {
    await budgetTable().update({ is_paid: !item.is_paid }).eq('id', item.id);
    fetchItems();
  };

  // Analytics
  const stats = useMemo(() => {
    const totalEstimated = items.reduce((s, i) => s + Number(i.estimated_cost), 0);
    const totalActual = items.reduce((s, i) => s + Number(i.actual_cost), 0);
    const totalPaid = items.filter(i => i.is_paid).reduce((s, i) => s + Number(i.actual_cost), 0);
    const totalUnpaid = totalActual - totalPaid;
    const overBudget = totalActual > totalEstimated;
    const savings = totalEstimated - totalActual;

    const byCategory = CATEGORIES.map(cat => {
      const catItems = items.filter(i => i.category === cat.name);
      const est = catItems.reduce((s, i) => s + Number(i.estimated_cost), 0);
      const act = catItems.reduce((s, i) => s + Number(i.actual_cost), 0);
      return { ...cat, estimated: est, actual: act, items: catItems, pct: est > 0 ? Math.min((act / est) * 100, 100) : 0 };
    }).filter(c => c.items.length > 0);

    return { totalEstimated, totalActual, totalPaid, totalUnpaid, overBudget, savings, byCategory };
  }, [items]);

  const filteredItems = activeCategory === 'all' ? items : items.filter(i => i.category === activeCategory);

  const fmt = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
  const fmtPlain = (n: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text('Wedding Budget Summary', 14, 22);
    doc.setFontSize(11);
    doc.text(`Total Budget: ${fmt(stats.totalEstimated)}  |  Spent: ${fmt(stats.totalActual)}  |  Remaining: ${fmt(Math.abs(stats.savings))}`, 14, 32);

    autoTable(doc, {
      startY: 40,
      head: [['Category', 'Item', 'Estimated (₹)', 'Actual (₹)', 'Paid', 'Notes']],
      body: items.map(i => [
        i.category, i.item_name, fmtPlain(Number(i.estimated_cost)),
        fmtPlain(Number(i.actual_cost)), i.is_paid ? 'Yes' : 'No', i.notes || ''
      ]),
    });
    doc.save('wedding-budget.pdf');
    toast({ title: 'Exported!', description: 'Budget PDF downloaded.' });
  };

  const exportCSV = () => {
    const headers = ['Category', 'Item Name', 'Estimated Cost', 'Actual Cost', 'Paid', 'Notes'];
    const rows = items.map(i => [
      i.category, i.item_name, Number(i.estimated_cost), Number(i.actual_cost),
      i.is_paid ? 'Yes' : 'No', i.notes || ''
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'wedding-budget.csv'; a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Exported!', description: 'Budget CSV downloaded.' });
  };

  const getAISuggestions = async () => {
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-budget-suggest', {
        body: { totalBudget: stats.totalEstimated || 500000, currentItems: items, guestCount: 200 },
      });
      if (error) throw error;
      setAiSuggestions(data);
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to get AI suggestions.' });
    }
    setAiLoading(false);
  };
  };

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-muted/30 page-transition">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary to-primary/80 text-primary-foreground py-10 animate-fade-in">
          <div className="container mx-auto px-4">
            <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
              <Wallet className="h-8 w-8" /> Wedding Budget Planner
            </h1>
            <p className="text-primary-foreground/80 mt-2 max-w-xl">
              Set budgets per category, track every expense, and stay on top of your wedding finances.
            </p>
            {items.length > 0 && (
              <div className="flex gap-2 mt-4">
                <Button variant="secondary" size="sm" onClick={exportPDF} className="gap-2">
                  <Download className="h-4 w-4" /> Export PDF
                </Button>
                <Button variant="secondary" size="sm" onClick={exportCSV} className="gap-2">
                  <FileSpreadsheet className="h-4 w-4" /> Export CSV
                </Button>
                <Button variant="secondary" size="sm" onClick={getAISuggestions} disabled={aiLoading} className="gap-2">
                  {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  AI Suggestions
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="container mx-auto px-4 py-8 space-y-8">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/10">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Budget</p>
                  <p className="text-lg font-bold">{fmt(stats.totalEstimated)}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-full bg-amber-100 dark:bg-amber-900/30">
                  <TrendingUp className="h-6 w-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Spent</p>
                  <p className="text-lg font-bold">{fmt(stats.totalActual)}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className="p-3 rounded-full bg-emerald-100 dark:bg-emerald-900/30">
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Paid</p>
                  <p className="text-lg font-bold">{fmt(stats.totalPaid)}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="hover-lift">
              <CardContent className="p-5 flex items-center gap-4">
                <div className={`p-3 rounded-full ${stats.overBudget ? 'bg-destructive/10' : 'bg-blue-100 dark:bg-blue-900/30'}`}>
                  {stats.overBudget
                    ? <AlertCircle className="h-6 w-6 text-destructive" />
                    : <IndianRupee className="h-6 w-6 text-blue-600" />
                  }
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{stats.overBudget ? 'Over Budget' : 'Remaining'}</p>
                  <p className={`text-lg font-bold ${stats.overBudget ? 'text-destructive' : ''}`}>
                    {fmt(Math.abs(stats.savings))}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Overall Progress */}
          {stats.totalEstimated > 0 && (
            <Card>
              <CardContent className="p-5">
                <div className="flex justify-between mb-2 text-sm">
                  <span className="text-muted-foreground">Overall Spending Progress</span>
                  <span className="font-medium">{Math.round((stats.totalActual / stats.totalEstimated) * 100)}%</span>
                </div>
                <Progress value={Math.min((stats.totalActual / stats.totalEstimated) * 100, 100)} className="h-3" />
              </CardContent>
            </Card>
          )}

          {/* AI Suggestions */}
          {aiSuggestions && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" /> AI Budget Suggestions
                </CardTitle>
                <CardDescription>Smart recommendations based on your wedding budget</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {aiSuggestions.overall_tips?.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-medium text-sm">💡 Tips</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      {aiSuggestions.overall_tips.map((tip: string, i: number) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-accent mt-0.5">•</span> {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiSuggestions.suggestions?.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {aiSuggestions.suggestions.map((s: any, i: number) => (
                      <div key={i} className="p-3 rounded-lg border bg-card">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-sm">{s.item_name}</p>
                            <p className="text-xs text-muted-foreground">{s.category}</p>
                          </div>
                          <Badge variant="outline">{fmt(s.estimated_cost)}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{s.tip}</p>
                      </div>
                    ))}
                  </div>
                )}
                <Button variant="ghost" size="sm" onClick={() => setAiSuggestions(null)}>Dismiss</Button>
              </CardContent>
            </Card>
          )}

          {/* Category Breakdown */}
          {stats.byCategory.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <PieChart className="h-5 w-5" /> Category Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {stats.byCategory.map(cat => (
                    <div key={cat.name} className="p-4 rounded-lg border bg-card space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-medium flex items-center gap-2">
                          <span className="text-lg">{cat.icon}</span> {cat.name}
                        </span>
                        <Badge variant="outline" className={cat.color}>{cat.items.length} items</Badge>
                      </div>
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>Budget: {fmt(cat.estimated)}</span>
                        <span>Spent: {fmt(cat.actual)}</span>
                      </div>
                      <Progress value={cat.pct} className="h-2" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Items List */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <div>
                <CardTitle className="text-lg">Budget Items</CardTitle>
                <CardDescription>{items.length} items total</CardDescription>
              </div>
              <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
                <DialogTrigger asChild>
                  <Button onClick={openAddDialog} className="gap-2">
                    <Plus className="h-4 w-4" /> Add Item
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>{editingItem ? 'Edit' : 'Add'} Budget Item</DialogTitle>
                    <DialogDescription>Fill in the details for your budget item.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <Select value={formCategory} onValueChange={setFormCategory}>
                        <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                        <SelectContent>
                          {CATEGORIES.map(c => (
                            <SelectItem key={c.name} value={c.name}>{c.icon} {c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Item Name</Label>
                      <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g. Main hall booking" maxLength={100} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Estimated Cost (₹)</Label>
                        <Input type="number" min="0" value={formEstimated} onChange={e => setFormEstimated(e.target.value)} placeholder="0" />
                      </div>
                      <div className="space-y-2">
                        <Label>Actual Cost (₹)</Label>
                        <Input type="number" min="0" value={formActual} onChange={e => setFormActual(e.target.value)} placeholder="0" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="paid" checked={formPaid} onCheckedChange={(v) => setFormPaid(!!v)} />
                      <Label htmlFor="paid">Marked as paid</Label>
                    </div>
                    <div className="space-y-2">
                      <Label>Notes (optional)</Label>
                      <Textarea value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Any additional notes..." maxLength={500} />
                    </div>
                  </div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button onClick={handleSave} disabled={saving}>
                      {saving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                      {editingItem ? 'Update' : 'Add'} Item
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {/* Category filter tabs */}
              <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-4">
                <TabsList className="flex-wrap h-auto gap-1">
                  <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                  {CATEGORIES.filter(c => items.some(i => i.category === c.name)).map(c => (
                    <TabsTrigger key={c.name} value={c.name} className="text-xs gap-1">
                      {c.icon} {c.name}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              {filteredItems.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Wallet className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>No budget items yet. Click "Add Item" to get started!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredItems.map(item => {
                    const catInfo = CATEGORIES.find(c => c.name === item.category);
                    const pct = Number(item.estimated_cost) > 0
                      ? Math.min((Number(item.actual_cost) / Number(item.estimated_cost)) * 100, 100)
                      : 0;
                    return (
                      <div key={item.id} className="flex items-center gap-4 p-4 rounded-lg border bg-card hover:shadow-md transition-shadow">
                        <Checkbox
                          checked={item.is_paid}
                          onCheckedChange={() => togglePaid(item)}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${catInfo?.color || 'bg-muted text-muted-foreground'}`}>
                              {catInfo?.icon} {item.category}
                            </span>
                            <span className={`font-medium ${item.is_paid ? 'line-through text-muted-foreground' : ''}`}>
                              {item.item_name}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                            <span>Budget: {fmt(Number(item.estimated_cost))}</span>
                            <span>Spent: {fmt(Number(item.actual_cost))}</span>
                          </div>
                          {Number(item.estimated_cost) > 0 && (
                            <Progress value={pct} className="h-1.5 mt-2" />
                          )}
                          {item.notes && (
                            <p className="text-xs text-muted-foreground mt-1 truncate">{item.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(item)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
