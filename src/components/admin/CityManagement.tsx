import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2, MapPin, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface City {
  id: string;
  name: string;
  state: string | null;
  is_active: boolean | null;
}

interface Area {
  id: string;
  city_id: string;
  name: string;
  is_active: boolean;
}

export function CityManagement() {
  const [cityDialog, setCityDialog] = useState(false);
  const [areaDialog, setAreaDialog] = useState(false);
  const [editingCity, setEditingCity] = useState<City | null>(null);
  const [editingArea, setEditingArea] = useState<Area | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<string>('');
  const [cityForm, setCityForm] = useState({ name: '', state: '', is_active: true });
  const [areaForm, setAreaForm] = useState({ name: '', is_active: true });
  const [expandedCities, setExpandedCities] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: cities = [] } = useQuery({
    queryKey: ['admin-cities'],
    queryFn: async () => {
      const { data, error } = await supabase.from('cities').select('*').order('name');
      if (error) throw error;
      return data as City[];
    },
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['admin-areas'],
    queryFn: async () => {
      const { data, error } = await (supabase.from('areas' as any).select('*').order('name') as any);
      if (error) throw error;
      return (data || []) as Area[];
    },
  });

  const saveCityMutation = useMutation({
    mutationFn: async () => {
      const payload = { name: cityForm.name, state: cityForm.state || null, is_active: cityForm.is_active };
      if (editingCity) {
        const { error } = await supabase.from('cities').update(payload).eq('id', editingCity.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('cities').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cities'] });
      toast({ title: editingCity ? 'City updated' : 'City added' });
      setCityDialog(false);
    },
    onError: (err: any) => toast({ variant: 'destructive', title: 'Error', description: err.message }),
  });

  const deleteCityMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('cities').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-cities'] });
      toast({ title: 'City deleted' });
    },
  });

  const saveAreaMutation = useMutation({
    mutationFn: async () => {
      const payload = { name: areaForm.name, city_id: selectedCityId, is_active: areaForm.is_active };
      if (editingArea) {
        const { error } = await (supabase.from('areas' as any).update(payload as any).eq('id', editingArea.id) as any);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from('areas' as any).insert(payload as any) as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-areas'] });
      toast({ title: editingArea ? 'Area updated' : 'Area added' });
      setAreaDialog(false);
    },
    onError: (err: any) => toast({ variant: 'destructive', title: 'Error', description: err.message }),
  });

  const deleteAreaMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.from('areas' as any).delete().eq('id', id) as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-areas'] });
      toast({ title: 'Area deleted' });
    },
  });

  const toggleExpand = (cityId: string) => {
    setExpandedCities(prev => {
      const next = new Set(prev);
      next.has(cityId) ? next.delete(cityId) : next.add(cityId);
      return next;
    });
  };

  const openAddCity = () => {
    setEditingCity(null);
    setCityForm({ name: '', state: '', is_active: true });
    setCityDialog(true);
  };

  const openEditCity = (city: City) => {
    setEditingCity(city);
    setCityForm({ name: city.name, state: city.state || '', is_active: city.is_active ?? true });
    setCityDialog(true);
  };

  const openAddArea = (cityId: string) => {
    setEditingArea(null);
    setSelectedCityId(cityId);
    setAreaForm({ name: '', is_active: true });
    setAreaDialog(true);
  };

  const openEditArea = (area: Area) => {
    setEditingArea(area);
    setSelectedCityId(area.city_id);
    setAreaForm({ name: area.name, is_active: area.is_active });
    setAreaDialog(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">City & Area Management</h2>
        <Button onClick={openAddCity}><Plus className="h-4 w-4 mr-2" /> Add City</Button>
      </div>

      <div className="space-y-2">
        {cities.map(city => {
          const cityAreas = areas.filter(a => a.city_id === city.id);
          const isExpanded = expandedCities.has(city.id);

          return (
            <Card key={city.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <button className="flex items-center gap-2 font-medium" onClick={() => toggleExpand(city.id)}>
                    {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <MapPin className="h-4 w-4 text-primary" />
                    {city.name}{city.state && `, ${city.state}`}
                    <span className="text-sm text-muted-foreground">({cityAreas.length} areas)</span>
                    {!city.is_active && <span className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded">Inactive</span>}
                  </button>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => openAddArea(city.id)}>
                      <Plus className="h-3 w-3 mr-1" /> Area
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => openEditCity(city)}><Edit2 className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteCityMutation.mutate(city.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>

                {isExpanded && cityAreas.length > 0 && (
                  <div className="mt-3 ml-8 space-y-1">
                    {cityAreas.map(area => (
                      <div key={area.id} className="flex items-center justify-between py-1 px-3 rounded bg-muted/50">
                        <span className="text-sm">{area.name} {!area.is_active && <span className="text-xs text-destructive">(Inactive)</span>}</span>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => openEditArea(area)}><Edit2 className="h-3 w-3" /></Button>
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => deleteAreaMutation.mutate(area.id)}><Trash2 className="h-3 w-3 text-destructive" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {isExpanded && cityAreas.length === 0 && (
                  <p className="mt-3 ml-8 text-sm text-muted-foreground">No areas added yet.</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* City Dialog */}
      <Dialog open={cityDialog} onOpenChange={setCityDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingCity ? 'Edit City' : 'Add City'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>City Name</Label><Input value={cityForm.name} onChange={e => setCityForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div><Label>State</Label><Input value={cityForm.state} onChange={e => setCityForm(f => ({ ...f, state: e.target.value }))} /></div>
            <div className="flex items-center gap-2">
              <Switch checked={cityForm.is_active} onCheckedChange={v => setCityForm(f => ({ ...f, is_active: v }))} />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCityDialog(false)}>Cancel</Button>
            <Button onClick={() => saveCityMutation.mutate()} disabled={!cityForm.name}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Area Dialog */}
      <Dialog open={areaDialog} onOpenChange={setAreaDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingArea ? 'Edit Area' : 'Add Area'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Area Name</Label><Input value={areaForm.name} onChange={e => setAreaForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div className="flex items-center gap-2">
              <Switch checked={areaForm.is_active} onCheckedChange={v => setAreaForm(f => ({ ...f, is_active: v }))} />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAreaDialog(false)}>Cancel</Button>
            <Button onClick={() => saveAreaMutation.mutate()} disabled={!areaForm.name}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
