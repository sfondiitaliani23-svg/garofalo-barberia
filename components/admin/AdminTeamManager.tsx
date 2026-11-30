'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import { toast } from 'sonner';
import { CalendarOff, Clock, Globe, Lock, Moon, Pencil, Plus, Sun, Trash2, UserCog, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getShopTimeString } from '@/lib/utils/booking-datetime';
import { useAdminSaveRegistration } from '@/components/admin/AdminSaveContext';
import {
  deleteAdminBarber,
  deleteAdminTimeOff,
  saveAdminBarber,
  saveAdminBarberSchedule,
  saveAdminTimeOff,
} from '@/lib/actions/admin';
import {
  buildBarberSchedule,
  defaultPeriodsForDay,
  isDayOpen,
  isBarberAdminOnly,
  SCHEDULE_PERIOD_LABELS,
  type AdminPeriodInput,
  type SchedulePeriod,
  type AdminDayScheduleInput,
} from '@/lib/utils/barber-schedule';
import { cn } from '@/lib/utils';
import { TeamWeekGrid } from '@/components/admin/TeamWeekGrid';
import type { Barber, BarberAvailability, BarberTimeOff } from '@/types/database';

const WEEK_DAYS = [
  { value: 1, label: 'Lunedì', fixedClosed: true },
  { value: 2, label: 'Martedì', fixedClosed: false },
  { value: 3, label: 'Mercoledì', fixedClosed: false },
  { value: 4, label: 'Giovedì', fixedClosed: false },
  { value: 5, label: 'Venerdì', fixedClosed: false },
  { value: 6, label: 'Sabato', fixedClosed: false },
  { value: 0, label: 'Domenica', fixedClosed: true },
] as const;

interface AdminTeamManagerProps {
  barbers: Barber[];
  availability: BarberAvailability[];
  timeOff: BarberTimeOff[];
}

function resolveBarberName(entry: BarberTimeOff) {
  if (!entry.barber_id) return 'Tutto il salone';
  const barber = entry.barber;
  if (Array.isArray(barber)) return barber[0]?.name ?? 'Barbiere';
  return barber?.name ?? 'Barbiere';
}

export function AdminTeamManager({ barbers, availability, timeOff }: AdminTeamManagerProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const initialBarberId = barbers.find((b) => b.is_active)?.id ?? barbers[0]?.id ?? '';
  const [selectedBarberId, setSelectedBarberId] = useState(initialBarberId);
  const [schedule, setSchedule] = useState<AdminDayScheduleInput[]>(() =>
    initialBarberId ? buildBarberSchedule(initialBarberId, availability, WEEK_DAYS) : []
  );

  const [barberModalOpen, setBarberModalOpen] = useState(false);
  const [editingBarber, setEditingBarber] = useState<Barber | null>(null);
  const [barberName, setBarberName] = useState('');
  const [barberRole, setBarberRole] = useState('Barbiere professionista');
  const [barberImageUrl, setBarberImageUrl] = useState('');
  const [barberBio, setBarberBio] = useState('');

  const [timeOffBarberId, setTimeOffBarberId] = useState<string>('all');
  const [timeOffStart, setTimeOffStart] = useState('');
  const [timeOffEnd, setTimeOffEnd] = useState('');
  const [timeOffReason, setTimeOffReason] = useState('');

  const [halfDayModalOpen, setHalfDayModalOpen] = useState(false);
  const [halfDayBarberId, setHalfDayBarberId] = useState<string>('all');
  const [halfDayDate, setHalfDayDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [halfDayPeriod, setHalfDayPeriod] = useState<'morning' | 'afternoon' | 'custom'>('afternoon');
  // 'morning' = blocca mattina (solo pomeriggio), 'afternoon' = blocca pomeriggio (solo mattina)
  const [halfDayStartTime, setHalfDayStartTime] = useState('15:30');
  const [halfDayEndTime, setHalfDayEndTime] = useState('23:59');
  const [halfDayReason, setHalfDayReason] = useState('Mezza giornata (solo mattina)');

  useEffect(() => {
    if (selectedBarberId) {
      setSchedule(buildBarberSchedule(selectedBarberId, availability, WEEK_DAYS));
    }
  }, [selectedBarberId, availability]);

  const selectedBarber = barbers.find((b) => b.id === selectedBarberId);
  const activeBarbers = barbers.filter((b) => b.is_active);
  const inactiveBarbers = barbers.filter((b) => !b.is_active);

  const upcomingTimeOff = useMemo(() => {
    const now = new Date();
    return timeOff.filter((entry) => new Date(entry.end_at) >= now);
  }, [timeOff]);

  const baselineSchedule = useMemo(
    () => (selectedBarberId ? buildBarberSchedule(selectedBarberId, availability, WEEK_DAYS) : []),
    [selectedBarberId, availability]
  );

  const scheduleDirty = useMemo(
    () => JSON.stringify(schedule) !== JSON.stringify(baselineSchedule),
    [baselineSchedule, schedule]
  );

  const timeOffDirty = Boolean(timeOffStart && timeOffEnd);

  const selectBarber = useCallback((barberId: string) => {
    setSelectedBarberId(barberId);
    setSchedule(buildBarberSchedule(barberId, availability, WEEK_DAYS));
  }, [availability]);

  function openCreateBarber() {
    setEditingBarber(null);
    setBarberName('');
    setBarberRole('Barbiere professionista');
    setBarberImageUrl('');
    setBarberBio('');
    setBarberModalOpen(true);
  }

  function openEditBarber(barber: Barber) {
    setEditingBarber(barber);
    setBarberName(barber.name);
    setBarberRole(barber.role);
    setBarberImageUrl(barber.image_url ?? '');
    setBarberBio(barber.bio ?? '');
    setBarberModalOpen(true);
  }

  const handleSaveBarber = useCallback(() => {
    if (!barberName.trim()) {
      toast.error('Inserisci il nome del barbiere');
      return;
    }

    startTransition(async () => {
      const result = await saveAdminBarber({
        id: editingBarber?.id,
        name: barberName,
        role: barberRole,
        imageUrl: barberImageUrl,
        bio: barberBio,
        isActive: true,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(editingBarber ? 'Barbiere modificato' : 'Barbiere aggiunto');
      setBarberModalOpen(false);
      if (result.barberId) selectBarber(result.barberId);
      router.refresh();
    });
  }, [
    barberBio,
    barberImageUrl,
    barberName,
    barberRole,
    editingBarber,
    router,
    selectBarber,
    startTransition,
  ]);

  function handleDeleteBarber(barber: Barber) {
    if (!window.confirm(`Rimuovere ${barber.name} dal team?`)) return;

    startTransition(async () => {
      const result = await deleteAdminBarber(barber.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(
        result.deactivated
          ? 'Barbiere disattivato (ha prenotazioni attive)'
          : 'Barbiere eliminato'
      );
      router.refresh();
    });
  }

  function updateSchedulePeriod(
    dayOfWeek: number,
    period: SchedulePeriod,
    patch: Partial<AdminPeriodInput>
  ) {
    setSchedule((current) =>
      current.map((day) =>
        day.dayOfWeek === dayOfWeek
          ? { ...day, [period]: { ...day[period], ...patch } }
          : day
      )
    );
  }

  function closeEntireDay(dayOfWeek: number) {
    setSchedule((current) =>
      current.map((day) =>
        day.dayOfWeek === dayOfWeek
          ? {
              ...day,
              morning: { ...day.morning, enabled: false },
              afternoon: { ...day.afternoon, enabled: false },
            }
          : day
      )
    );
  }

  function openDefaultDay(dayOfWeek: number) {
    setSchedule((current) =>
      current.map((day) => (day.dayOfWeek === dayOfWeek ? defaultPeriodsForDay(dayOfWeek) : day))
    );
  }

  const handleSaveSchedule = useCallback(() => {
    if (!selectedBarberId) return;

    startTransition(async () => {
      const result = await saveAdminBarberSchedule(selectedBarberId, schedule);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if (result.emailsSent && result.emailsSent > 0) {
        toast.success(`Orari aggiornati — ${result.emailsSent} clienti avvisati via email`);
      } else if (result.scheduleChanges && result.scheduleChanges > 0) {
        toast.success('Orari aggiornati (email non inviate: Resend non configurato)');
      } else {
        toast.success('Orari aggiornati');
      }
      router.refresh();
    });
  }, [router, schedule, selectedBarberId, startTransition]);

  const handleAddTimeOff = useCallback(() => {
    if (!timeOffStart || !timeOffEnd) {
      toast.error('Scegli sia «Dal» sia «Al»');
      return;
    }
    if (timeOffEnd < timeOffStart) {
      toast.error('La data «Al» deve essere uguale o successiva a «Dal»');
      return;
    }

    startTransition(async () => {
      let result: Awaited<ReturnType<typeof saveAdminTimeOff>>;
      try {
        result = await saveAdminTimeOff({
          barberId: timeOffBarberId === 'all' ? null : timeOffBarberId,
          startDate: timeOffStart,
          endDate: timeOffEnd,
          reason: timeOffReason,
        });
      } catch {
        toast.error('Connessione assente o sessione scaduta. Ricarica la pagina e riprova.');
        return;
      }

      if (!result.ok) {
        toast.error(result.error, { duration: 10000 });
        return;
      }

      if (result.emailsSent && result.emailsSent > 0) {
        toast.success(`Ferie registrate — ${result.emailsSent} clienti avvisati via email`);
      } else {
        toast.success('Periodo bloccato');
      }
      setTimeOffStart('');
      setTimeOffEnd('');
      setTimeOffReason('');
      router.refresh();
    });
  }, [
    router,
    startTransition,
    timeOffBarberId,
    timeOffEnd,
    timeOffReason,
    timeOffStart,
  ]);

  const handleSaveHalfDay = useCallback(() => {
    if (!halfDayDate) {
      toast.error('Seleziona la data per la chiusura');
      return;
    }

    startTransition(async () => {
      let startT = halfDayStartTime;
      let endT = halfDayEndTime;

      if (halfDayPeriod === 'morning') {
        // Blocca la mattina → l'operatore lavora solo il pomeriggio
        startT = '08:30';
        endT = '13:00';
      } else if (halfDayPeriod === 'afternoon') {
        // Blocca il pomeriggio → l'operatore lavora solo la mattina
        startT = '15:30';
        endT = '23:59';
      }

      const result = await saveAdminTimeOff({
        barberId: halfDayBarberId === 'all' ? null : halfDayBarberId,
        startDate: halfDayDate,
        endDate: halfDayDate,
        startTime: startT,
        endTime: endT,
        reason: halfDayReason || 'Mezza giornata (solo mattina)',
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success('Chiusura mezza giornata salvata con successo!');
      setHalfDayModalOpen(false);
      router.refresh();
    });
  }, [
    halfDayBarberId,
    halfDayDate,
    halfDayEndTime,
    halfDayPeriod,
    halfDayReason,
    halfDayStartTime,
    router,
    startTransition,
  ]);

  const handleSaveAll = useCallback(() => {
    if (barberModalOpen) {
      handleSaveBarber();
      return;
    }
    // 30/11/2026: prima, con orari modificati, il «Salva» salvava solo quelli e le ferie restavano ferme.
    if (scheduleDirty) {
      handleSaveSchedule();
    }
    if (timeOffDirty) {
      handleAddTimeOff();
    }
  }, [
    barberModalOpen,
    handleAddTimeOff,
    handleSaveBarber,
    handleSaveSchedule,
    scheduleDirty,
    timeOffDirty,
  ]);

  useAdminSaveRegistration(
    barberModalOpen || scheduleDirty || timeOffDirty
      ? { isDirty: true, isSaving: pending, save: handleSaveAll }
      : null
  );

  function handleDeleteTimeOff(entry: BarberTimeOff) {
    if (!window.confirm('Eliminare questo periodo di assenza?')) return;

    startTransition(async () => {
      const result = await deleteAdminTimeOff(entry.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success('Assenza eliminata');
      router.refresh();
    });
  }

  return (
    <div className="space-y-10">
      <TeamWeekGrid
        barbers={barbers}
        availability={availability}
        timeOff={timeOff}
        onEdit={(id) => {
          selectBarber(id);
          requestAnimationFrame(() =>
            document.getElementById('orari-barbiere')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          );
        }}
      />

      <section id="modifica-turni" className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl uppercase text-gold">Barbieri</h2>
            <p className="mt-1 text-sm text-white/50">Gestisci il team del salone</p>
          </div>
          <Button onClick={openCreateBarber}>
            <Plus size={16} />
            Nuovo barbiere
          </Button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activeBarbers.map((barber) => (
            <BarberCard
              key={barber.id}
              barber={barber}
              selected={selectedBarberId === barber.id}
              pending={pending}
              onSelect={() => selectBarber(barber.id)}
              onEdit={() => openEditBarber(barber)}
              onDelete={() => handleDeleteBarber(barber)}
            />
          ))}
        </div>

        {inactiveBarbers.length > 0 && (
          <div className="mt-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/60">
              Barbieri disattivati
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 opacity-70">
              {inactiveBarbers.map((barber) => (
                <BarberCard
                  key={barber.id}
                  barber={barber}
                  selected={selectedBarberId === barber.id}
                  pending={pending}
                  inactive
                  onSelect={() => selectBarber(barber.id)}
                  onEdit={() => openEditBarber(barber)}
                  onDelete={() => handleDeleteBarber(barber)}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {selectedBarber && (
        <section id="orari-barbiere" className="scroll-mt-24 rounded-xl border border-white/10 bg-[#111] p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-gold" />
              <h2 className="font-display text-xl uppercase text-gold">
                Orari — {selectedBarber.name}
              </h2>
            </div>
            <p className="text-xs text-white/45">
              Mattina e pomeriggio come sul sito (sabato 08:30–14:00 e 14:30–20:00). Puoi aprire solo mezza giornata.
            </p>
          </div>

          <div className="space-y-3">
            {WEEK_DAYS.filter((day) => !day.fixedClosed).map((day) => {
              const row = schedule.find((item) => item.dayOfWeek === day.value);
              if (!row) return null;
              const dayOpen = isDayOpen(row);

              return (
                <div
                  key={day.value}
                  className="rounded-lg border border-white/10 bg-[#0a0a0a] px-4 py-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="font-medium">{day.label}</p>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => (dayOpen ? closeEntireDay(day.value) : openDefaultDay(day.value))}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-semibold transition disabled:opacity-50',
                        dayOpen
                          ? 'border-white/15 text-white/60 hover:border-red-500/40 hover:text-red-300'
                          : 'border-gold/40 bg-gold/10 text-gold hover:bg-gold/20'
                      )}
                    >
                      {dayOpen ? 'Chiudi tutto il giorno' : 'Apri giornata standard'}
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(['morning', 'afternoon'] as const).map((period) => {
                      const slot = row[period];
                      return (
                        <div
                          key={period}
                          className="grid gap-3 border-t border-white/5 pt-3 sm:grid-cols-[130px_1fr_1fr]"
                        >
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={slot.enabled}
                              disabled={pending}
                              onChange={(e) =>
                                updateSchedulePeriod(day.value, period, { enabled: e.target.checked })
                              }
                              className="accent-gold"
                            />
                            <span className="font-medium text-gold">{SCHEDULE_PERIOD_LABELS[period]}</span>
                          </label>
                          <div>
                            <Label className="text-xs text-white/45">Apertura</Label>
                            <Input
                              type="time"
                              value={slot.startTime}
                              disabled={!slot.enabled || pending}
                              onChange={(e) =>
                                updateSchedulePeriod(day.value, period, { startTime: e.target.value })
                              }
                              className="mt-1"
                            />
                          </div>
                          <div>
                            <Label className="text-xs text-white/45">Chiusura</Label>
                            <Input
                              type="time"
                              value={slot.endTime}
                              disabled={!slot.enabled || pending}
                              onChange={(e) =>
                                updateSchedulePeriod(day.value, period, { endTime: e.target.value })
                              }
                              className="mt-1"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-white/10 bg-[#111] p-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarOff size={18} className="text-gold" />
            <h2 className="font-display text-xl uppercase text-gold">Ferie e assenze</h2>
          </div>
          <button
            type="button"
            onClick={() => setHalfDayModalOpen(true)}
            className="flex items-center gap-2 rounded-full border border-gold/40 bg-gold/15 px-4 py-2 text-xs font-bold uppercase tracking-wider text-gold transition hover:bg-gold hover:text-black shadow-lg focus:outline-none"
          >
            <Zap size={14} />
            Chiudi Mezza Giornata
          </button>
        </div>

        <div className="grid gap-4 rounded-lg border border-white/10 bg-[#0a0a0a] p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="timeoff-barber">Barbiere</Label>
            <select
              id="timeoff-barber"
              value={timeOffBarberId}
              onChange={(e) => setTimeOffBarberId(e.target.value)}
              className="mt-1 flex h-11 w-full rounded-md border border-white/15 bg-[#1a1a1a] px-4 text-sm text-white"
            >
              <option value="all">Tutto il salone</option>
              {activeBarbers.map((barber) => (
                <option key={barber.id} value={barber.id}>{barber.name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="timeoff-start">Dal</Label>
            <Input
              id="timeoff-start"
              type="date"
              value={timeOffStart}
              onChange={(e) => setTimeOffStart(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="timeoff-end">Al</Label>
            <Input
              id="timeoff-end"
              type="date"
              value={timeOffEnd}
              onChange={(e) => setTimeOffEnd(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="timeoff-reason">Motivo (opz.)</Label>
            <Input
              id="timeoff-reason"
              value={timeOffReason}
              onChange={(e) => setTimeOffReason(e.target.value)}
              placeholder="Es. Ferie, malattia..."
              className="mt-1"
            />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-2 lg:col-span-4">
            <p className="mr-auto text-xs text-white/50">
              I giorni scelti sono compresi: dal primo all&apos;ultimo, tutto il giorno.
            </p>
            <button
              type="button"
              onClick={handleAddTimeOff}
              disabled={pending || !timeOffStart || !timeOffEnd}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-black transition hover:bg-gold-light disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CalendarOff size={14} />
              {pending ? 'Salvataggio...' : 'Blocca periodo'}
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-2">
          {upcomingTimeOff.length === 0 ? (
            <p className="text-sm text-white/45">Nessuna ferie o assenza programmata.</p>
          ) : (
            upcomingTimeOff.map((entry) => {
              const startDate = parseISO(entry.start_at);
              const endDate = parseISO(entry.end_at);
              const startTime = getShopTimeString(startDate);
              const endTime = getShopTimeString(endDate);
              const isSameDay = format(startDate, 'yyyy-MM-dd') === format(endDate, 'yyyy-MM-dd');
              const durationHours = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60);
              const isHalfDay = isSameDay && durationHours < 16;

              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0a0a0a] px-4 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-white">{resolveBarberName(entry)}</p>
                      {isHalfDay && (
                        <span className="rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[10px] font-bold text-gold uppercase tracking-wider">
                          Mezza giornata ({startTime} – {endTime})
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-white/60">
                      {format(startDate, 'd MMM yyyy', { locale: it })}
                      {!isSameDay && ` — ${format(endDate, 'd MMM yyyy', { locale: it })}`}
                    </p>
                    {entry.reason && (
                      <p className="mt-1 text-xs text-white/45">{entry.reason}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteTimeOff(entry)}
                    disabled={pending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/60 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/25 disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    Elimina
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {barberModalOpen && (
        <div
          onClick={() => setBarberModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto admin-modal-scroll rounded-xl border border-white/15 bg-[#111] p-6 shadow-2xl"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-xl uppercase text-gold">
                {editingBarber ? 'Modifica barbiere' : 'Nuovo barbiere'}
              </h2>
              <button type="button" onClick={() => setBarberModalOpen(false)} className="text-white/50 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <Label htmlFor="barber-name">Nome *</Label>
                <Input
                  id="barber-name"
                  value={barberName}
                  onChange={(e) => setBarberName(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="barber-role">Ruolo *</Label>
                <Input
                  id="barber-role"
                  value={barberRole}
                  onChange={(e) => setBarberRole(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="barber-image">URL foto (opz.)</Label>
                <Input
                  id="barber-image"
                  value={barberImageUrl}
                  onChange={(e) => setBarberImageUrl(e.target.value)}
                  placeholder="/assets/sostituisci-immagini/team/..."
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="barber-bio">Bio (opz.)</Label>
                <textarea
                  id="barber-bio"
                  value={barberBio}
                  onChange={(e) => setBarberBio(e.target.value)}
                  rows={3}
                  className="mt-1 flex w-full rounded-md border border-white/15 bg-[#1a1a1a] px-4 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={handleSaveBarber}
                disabled={pending}
                className={cn(
                  'inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition disabled:opacity-50',
                  editingBarber
                    ? 'border border-yellow-500/60 bg-yellow-500/15 text-yellow-300 hover:bg-yellow-500/25'
                    : 'bg-gold text-black hover:bg-gold-light'
                )}
              >
                <UserCog size={16} />
                {pending ? 'Salvataggio...' : editingBarber ? 'Salva modifiche' : 'Aggiungi barbiere'}
              </button>
            </div>
          </div>
        </div>
      )}

      {halfDayModalOpen && (
        <div
          onClick={() => setHalfDayModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden rounded-xl border border-white/15 bg-[#111] p-6 shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Zap size={20} className="text-gold" />
                <h2 className="font-display text-lg uppercase text-gold">Chiudi Mezza Giornata</h2>
              </div>
              <button
                type="button"
                onClick={() => setHalfDayModalOpen(false)}
                className="text-white/50 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content (Scrollable) */}
            <div className="admin-modal-scroll flex-1 overflow-y-auto min-h-0 py-4 pr-1 space-y-4">
              <div>
                <Label htmlFor="halfday-barber">Chi chiudere?</Label>
                <select
                  id="halfday-barber"
                  value={halfDayBarberId}
                  onChange={(e) => setHalfDayBarberId(e.target.value)}
                  className="mt-1 flex h-11 w-full rounded-md border border-white/15 bg-[#1a1a1a] px-4 text-sm text-white"
                >
                  <option value="all">Tutto il salone (Tutti)</option>
                  {activeBarbers.map((barber) => (
                    <option key={barber.id} value={barber.id}>
                      {barber.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="halfday-date">Data della chiusura</Label>
                <Input
                  id="halfday-date"
                  type="date"
                  value={halfDayDate}
                  onChange={(e) => setHalfDayDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="mb-2 block">Quale turno bloccare?</Label>
                <p className="mb-2 text-xs text-white/45">Seleziona il turno da chiudere — l&apos;altro rimarrà aperto.</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHalfDayPeriod('morning');
                      setHalfDayStartTime('08:30');
                      setHalfDayEndTime('13:00');
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                      halfDayPeriod === 'morning'
                        ? 'border-gold bg-gold/20 text-gold font-bold'
                        : 'border-white/15 bg-[#1a1a1a] text-white/70 hover:bg-white/10'
                    }`}
                  >
                    <Moon size={20} />
                    <span className="text-xs font-bold uppercase">Blocca Mattina</span>
                    <span className="text-xs opacity-90 text-center">Aperto solo pomeriggio</span>
                    <span className="text-[11px] opacity-65">blocca 08:30–13:00</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHalfDayPeriod('afternoon');
                      setHalfDayStartTime('15:30');
                      setHalfDayEndTime('23:59');
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                      halfDayPeriod === 'afternoon'
                        ? 'border-gold bg-gold/20 text-gold font-bold'
                        : 'border-white/15 bg-[#1a1a1a] text-white/70 hover:bg-white/10'
                    }`}
                  >
                    <Sun size={20} />
                    <span className="text-xs font-bold uppercase">Blocca Pomeriggio</span>
                    <span className="text-xs opacity-90 text-center">Aperto solo mattina</span>
                    <span className="text-[11px] opacity-65">blocca 15:30–fine</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setHalfDayPeriod('custom')}
                  className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition ${
                    halfDayPeriod === 'custom'
                      ? 'border-gold bg-gold/20 text-gold font-bold'
                      : 'border-white/10 bg-white/5 text-white/50 hover:bg-white/10'
                  }`}
                >
                  <Clock size={14} />
                  Orari personalizzati
                </button>
              </div>

              {halfDayPeriod === 'custom' && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-[#1a1a1a] p-3">
                  <div>
                    <Label htmlFor="halfday-start">Dalle ore</Label>
                    <Input
                      id="halfday-start"
                      type="time"
                      value={halfDayStartTime}
                      onChange={(e) => setHalfDayStartTime(e.target.value)}
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label htmlFor="halfday-end">Alle ore</Label>
                    <Input
                      id="halfday-end"
                      type="time"
                      value={halfDayEndTime}
                      onChange={(e) => setHalfDayEndTime(e.target.value)}
                      className="mt-1 text-xs"
                    />
                  </div>
                </div>
              )}

              <div>
                <Label htmlFor="halfday-reason">Motivo (opzionale)</Label>
                <Input
                  id="halfday-reason"
                  value={halfDayReason}
                  onChange={(e) => setHalfDayReason(e.target.value)}
                  placeholder="Es. Chiusura pomeridiana, festa..."
                  className="mt-1"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 gap-2 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => setHalfDayModalOpen(false)}
                disabled={pending}
                className="flex-1 rounded-full border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white/70 transition hover:bg-white/10 disabled:opacity-50"
              >
                Annulla
              </button>
              <Button
                type="button"
                onClick={handleSaveHalfDay}
                disabled={pending}
                className="flex-1 bg-gold font-bold uppercase text-black hover:bg-gold-light"
              >
                {pending ? 'Salvataggio...' : 'Salva'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BarberCard({
  barber,
  selected,
  pending,
  inactive = false,
  onSelect,
  onEdit,
  onDelete,
}: {
  barber: Barber;
  selected: boolean;
  pending: boolean;
  inactive?: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border p-4 transition',
        selected ? 'border-gold bg-gold/10' : 'border-white/10 bg-[#111] hover:border-white/20'
      )}
    >
      <button type="button" onClick={onSelect} className="w-full text-left">
        <div className="flex items-center gap-3">
          {barber.image_url ? (
            <Image
              src={barber.image_url}
              alt={barber.name}
              width={48}
              height={60}
              className="h-14 w-11 rounded object-cover object-top"
            />
          ) : (
            <div className="flex h-14 w-11 items-center justify-center rounded bg-white/10 text-white/40">
              <UserCog size={20} />
            </div>
          )}
          <div>
            <p className="font-medium">
              {barber.name}
              {inactive && <span className="ml-2 text-xs text-white/40">(disattivo)</span>}
            </p>
            <p className="text-xs text-gold">{barber.role}</p>
            {isBarberAdminOnly(barber.name) ? (
              <span className="inline-block rounded bg-amber-500/20 border border-amber-500/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 mt-1">
                <Lock size={10} className="mr-1 inline-block -translate-y-px" aria-hidden="true" />Solo Staff / Admin
              </span>
            ) : (
              <span className="inline-block rounded bg-emerald-500/20 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 mt-1">
                <Globe size={10} className="mr-1 inline-block -translate-y-px" aria-hidden="true" />Prenotabile Online
              </span>
            )}
          </div>
        </div>
      </button>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onEdit}
          disabled={pending}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-yellow-500/60 bg-yellow-500/15 px-3 py-1.5 text-xs font-semibold text-yellow-300 transition hover:bg-yellow-500/25 disabled:opacity-50"
        >
          <Pencil size={14} />
          Modifica
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={pending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-500/60 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/25 disabled:opacity-50"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}