import { useState, useEffect } from 'react';
import { format, isSameDay } from 'date-fns';
import { CalendarDays, Plus, Trash2, X } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface AvailabilityCalendarProps {
  vendorId: string;
}

interface BlockedDate {
  id: string;
  date: string;
  note: string | null;
  is_available: boolean;
}

export function AvailabilityCalendar({ vendorId }: AvailabilityCalendarProps) {
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchBlockedDates();
  }, [vendorId]);

  const fetchBlockedDates = async () => {
    try {
      const { data, error } = await supabase
        .from('vendor_availability')
        .select('*')
        .eq('vendor_id', vendorId)
        .eq('is_available', false);

      if (error) throw error;
      setBlockedDates(data || []);
    } catch (error) {
      console.error('Error fetching availability:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) return;
    setSelectedDate(date);
    
    const isBlocked = blockedDates.some(bd => 
      isSameDay(new Date(bd.date), date)
    );
    
    if (!isBlocked) {
      setShowBlockDialog(true);
    }
  };

  const handleBlockDate = async () => {
    if (!selectedDate) return;
    
    setProcessing(true);
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      
      const { error } = await supabase
        .from('vendor_availability')
        .insert({
          vendor_id: vendorId,
          date: dateStr,
          is_available: false,
          note: note || null,
        });

      if (error) throw error;

      toast({
        title: 'Date Blocked',
        description: `${format(selectedDate, 'PPP')} has been marked as unavailable.`,
      });

      fetchBlockedDates();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to block date.',
      });
    } finally {
      setProcessing(false);
      setShowBlockDialog(false);
      setNote('');
      setSelectedDate(undefined);
    }
  };

  const handleUnblockDate = async (blockedDate: BlockedDate) => {
    try {
      const { error } = await supabase
        .from('vendor_availability')
        .delete()
        .eq('id', blockedDate.id);

      if (error) throw error;

      toast({
        title: 'Date Unblocked',
        description: `${format(new Date(blockedDate.date), 'PPP')} is now available.`,
      });

      fetchBlockedDates();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to unblock date.',
      });
    }
  };

  const modifiers = {
    blocked: blockedDates.map(bd => new Date(bd.date)),
  };

  const modifiersClassNames = {
    blocked: 'bg-destructive/20 text-destructive hover:bg-destructive/30',
  };

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="animate-pulse">
          <CardContent className="p-6">
            <div className="h-[300px] bg-muted rounded" />
          </CardContent>
        </Card>
        <Card className="animate-pulse">
          <CardContent className="p-6">
            <div className="h-[300px] bg-muted rounded" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display font-bold">Availability Calendar</h2>
        <p className="text-muted-foreground">
          Block dates when you're not available for bookings
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Calendar */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              Select Dates to Block
            </CardTitle>
            <CardDescription>
              Click on a date to mark it as unavailable
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={handleDateSelect}
              modifiers={modifiers}
              modifiersClassNames={modifiersClassNames}
              disabled={{ before: new Date() }}
              className={cn("rounded-md border pointer-events-auto")}
            />
            <div className="mt-4 flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded bg-destructive/20" />
                <span className="text-muted-foreground">Blocked</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 rounded bg-primary" />
                <span className="text-muted-foreground">Selected</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Blocked Dates List */}
        <Card>
          <CardHeader>
            <CardTitle>Blocked Dates</CardTitle>
            <CardDescription>
              {blockedDates.length} date{blockedDates.length !== 1 ? 's' : ''} blocked
            </CardDescription>
          </CardHeader>
          <CardContent>
            {blockedDates.length === 0 ? (
              <div className="text-center py-8">
                <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  No dates blocked. Click on the calendar to block dates.
                </p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {blockedDates
                  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                  .map((blockedDate) => (
                    <div
                      key={blockedDate.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex-1">
                        <p className="font-medium">
                          {format(new Date(blockedDate.date), 'EEEE, MMMM d, yyyy')}
                        </p>
                        {blockedDate.note && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {blockedDate.note}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleUnblockDate(blockedDate)}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Block Date Dialog */}
      <Dialog open={showBlockDialog} onOpenChange={setShowBlockDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Block Date</DialogTitle>
            <DialogDescription>
              Mark {selectedDate ? format(selectedDate, 'PPP') : ''} as unavailable for bookings.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <label className="text-sm font-medium">Reason (optional)</label>
            <Textarea
              placeholder="e.g., Personal commitment, Already booked elsewhere..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-2"
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBlockDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleBlockDate} disabled={processing}>
              {processing ? 'Blocking...' : 'Block Date'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
