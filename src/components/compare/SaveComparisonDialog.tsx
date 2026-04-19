import { useState } from 'react';
import { Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { useSavedComparisons } from '@/hooks/useSavedComparisons';
import { toast } from 'sonner';

interface Props {
  vendorIds: string[];
}

export function SaveComparisonDialog({ vendorIds }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { save } = useSavedComparisons();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleClick = () => {
    if (!user) {
      toast.info('Please sign in to save your comparison');
      navigate('/auth');
      return;
    }
    setOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Give your shortlist a name');
      return;
    }
    setSaving(true);
    const result = await save(name, vendorIds, notes);
    setSaving(false);
    if (result) {
      setOpen(false);
      setName('');
      setNotes('');
    }
  };

  return (
    <>
      <Button onClick={handleClick} disabled={vendorIds.length < 2} variant="default">
        <Save className="h-4 w-4 mr-1" /> Save Shortlist
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Comparison</DialogTitle>
            <DialogDescription>
              Save these {vendorIds.length} vendors as a named shortlist. Access it anytime from your dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="cmp-name">Shortlist name *</Label>
              <Input
                id="cmp-name"
                placeholder="e.g. Photographers Mumbai, Top Caterers"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                maxLength={80}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cmp-notes">Notes (optional)</Label>
              <Textarea
                id="cmp-notes"
                placeholder="Add any notes for yourself..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
