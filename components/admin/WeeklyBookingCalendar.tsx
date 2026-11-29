'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { differenceInMinutes, format } from 'date-fns';
import { it } from 'date-fns/locale';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdminAppointmentForm } from '@/components/admin/AdminAppointmentForm';
import { WeekMonthPicker } from '@/components/admin/WeekMonthPicker';
import { getShopDateString, getShopTimeString } from '@/lib/utils/booking-datetime';

import {
  buildWeekGrid,
  generateCalendarTimeSlots,
  getWorkingDays,
  dateKey,
  type CalendarAppointment,
} from '@/lib/utils/week-calendar';
import { cn } from '@/lib/utils';
import type { Barber, BarberTimeOff, Service } from '@/types/database';

interface WeeklyBookingCalendarProps {
  barbers: Barber[];
  services: Service[];
  appointments: CalendarAppointment[];
  timeOff: BarberTimeOff[];
  weekStartIso: string;
  initialBarberId?: string;
}

export function WeeklyBookingCalendar({
  barbers,
  services,
  appointments: initialAppointments,
  timeOff,
  weekStartIso,
  initialBarberId,
}: WeeklyBookingCalendarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const weekStart = new Date(weekStartIso);
  const [barberId, setBarberId] = useState(
    searchParams.get('barber') ?? initialBarberId ?? barbers[0]?.id ?? ''
  );
  const [modalOpen, setModalOpen] = useState(false);
  // Filtri avanzati (concept 02): non nascondono le card, le sbiadiscono,
  // così uno slot occupato non sembra mai libero.
  const [serviceFilter, setServiceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();
  const matchesFilters = (apt: CalendarAppointment) => {
    const service = apt.service as { name: string } | null;
    if (serviceFilter !== 'all' && service?.name !== serviceFilter) return false;
    if (statusFilter !== 'all' && apt.status !== statusFilter) return false;
    if (normalizedQuery) {
      const hay = `${apt.customer_name ?? ''} ${apt.customer_phone ?? ''}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  };
  const filtersActive = serviceFilter !== 'all' || statusFilter !== 'all' || normalizedQuery !== '';
  const [selectedAppointment, setSelectedAppointment] = useState<CalendarAppointment | null>(null);
  const [prefillDate, setPrefillDate] = useState<string | undefined>();
  const [prefillTime, setPrefillTime] = useState<string | undefined>();

  useEffect(() => {
    const urlBarber = searchParams.get('barber');
    if (urlBarber) {
      setBarberId(urlBarber);
    } else if (initialBarberId) {
      setBarberId(initialBarberId);
    }
  }, [initialBarberId, searchParams]);

  const days = useMemo(() => getWorkingDays(weekStart, initialAppointments), [weekStart, initialAppointments]);
  const timeSlots = useMemo(() => generateCalendarTimeSlots(), []);
  const grid = useMemo(
    () => buildWeekGrid(days, timeSlots, initialAppointments, barberId, timeOff, barbers),
    [barberId, days, initialAppointments, timeOff, timeSlots, barbers]
  );
  const selectedBarber = barbers.find((b) => b.id === barberId);

  function selectBarber(nextBarberId: string) {
    setBarberId(nextBarberId);
    const params = new URLSearchParams(searchParams.toString());
    params.set('barber', nextBarberId);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/admin/prenotazioni?${params.toString()}`);
    }
  }

  function openCreate(day: Date, time: string) {
    setSelectedAppointment(null);
    setPrefillDate(dateKey(day));
    setPrefillTime(time);
    setModalOpen(true);
  }

  function openEdit(apt: CalendarAppointment) {
    setSelectedAppointment(apt);
    setPrefillDate(undefined);
    setPrefillTime(undefined);
    setModalOpen(true);
  }

  function handleSaved() {
    startTransition(() => {
      router.refresh();
    });
  }

  const weekLabel = `${format(days[0], 'd MMM', { locale: it })} – ${format(days[days.length - 1], 'd MMM yyyy', { locale: it })}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <WeekMonthPicker weekStart={weekStart} weekLabel={weekLabel} />

        <Button
          onClick={() => {
            setSelectedAppointment(null);
            setPrefillDate(getShopDateString(new Date()));
            setPrefillTime(undefined);
            setModalOpen(true);
          }}
        >
          <Plus size={16} />
          Nuova prenotazione
        </Button>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <label className="admin-filter">
          <span className="sr-only">Barbiere</span>
          <select value={barberId} onChange={(e) => selectBarber(e.target.value)}>
            <option value="all">Tutti i barbieri</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-filter">
          <span className="sr-only">Servizio</span>
          <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)}>
            <option value="all">Tutti i servizi</option>
            {services.map((sv) => (
              <option key={sv.id} value={sv.name}>
                {sv.name}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-filter">
          <span className="sr-only">Stato</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Tutti gli stati</option>
            <option value="confirmed">Confermato</option>
            <option value="completed">Completato</option>
            <option value="cancelled">Annullato</option>
            <option value="no_show">Non presentato</option>
          </select>
        </label>
        <label className="admin-filter admin-filter--search">
          <Search size={14} aria-hidden />
          <span className="sr-only">Cerca cliente</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca cliente o telefono..."
          />
        </label>
      </div>
      {filtersActive && (
        <button
          type="button"
          onClick={() => {
            setServiceFilter('all');
            setStatusFilter('all');
            setQuery('');
          }}
          className="mt-2 text-xs text-gold hover:underline"
        >
          Azzera filtri
        </button>
      )}

      <p className="mt-2 text-sm text-white/50">
        {barberId === 'all' ? (
          <>Visualizzazione di <strong className="text-gold">Tutti i barbieri</strong> — clicca un appuntamento per modificarlo</>
        ) : (
          <>Calendario di <strong className="text-gold">{selectedBarber?.name}</strong> — clicca uno slot libero per prenotare, o un appuntamento per modificarlo</>
        )}
      </p>

      <div className="mt-6 overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-[#0a0a0a]">
              <th className="sticky left-0 z-10 w-16 border-r border-white/10 bg-[#0a0a0a] px-2 py-3 text-xs font-semibold uppercase text-white/50">
                Ora
              </th>
              {days.map((day) => (
                <th key={dateKey(day)} className="min-w-[120px] px-2 py-3 text-center">
                  <span className="block text-xs uppercase text-white/50">
                    {format(day, 'EEE', { locale: it })}
                  </span>
                  <span className="block font-semibold text-gold">
                    {format(day, 'd MMM', { locale: it })}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row) => {
              const timeCell = row[0];
              if (timeCell.type !== 'time') return null;
              const time = timeCell.time;

              return (
                <tr key={time} className="border-b border-white/5">
                  <td className="sticky left-0 z-10 border-r border-white/10 bg-[#0a0a0a] px-2 py-1 text-center text-xs text-white/60">
                    {time}
                  </td>
                  {row.slice(1).map((cell, ci) => {
                    if (cell.type === 'skip') return null;

                    if (cell.type === 'closed' || cell.type === 'unavailable') {
                      return (
                        <td
                          key={ci}
                          className={cn(
                            'px-1 py-1',
                            cell.type === 'unavailable' ? 'bg-[#0d0d0d]' : 'bg-[#0d0d0d]'
                          )}
                        >
                          <div
                            className={cn(
                              'h-10 rounded',
                              cell.type === 'unavailable'
                                ? 'bg-white/[0.03] ring-1 ring-inset ring-white/5'
                                : 'bg-white/[0.02]'
                            )}
                            title={cell.type === 'unavailable' ? 'Non disponibile (ferie o chiusura)' : undefined}
                          />
                        </td>
                      );
                    }

                    if (cell.type === 'appointment') {
                      const list = (cell as any).appointmentsList || [cell.appointment];
                      return (
                        <td key={ci} rowSpan={cell.rowSpan} className="border-l border-white/5 px-1 py-1 align-top space-y-1.5 min-w-[140px]">
                          {list.map((apt: CalendarAppointment) => {
                            const service = apt.service as { name: string } | null;
                            const barber = apt.barber as { name: string } | null;
                            const isCompleted = apt.status === 'completed';
                            const isCancelled = apt.status === 'cancelled';

                            const isNoShow = apt.status === 'no_show';
                            const matches = matchesFilters(apt);
                            const cardClass = cn(
                              'border-white/10 bg-[#121212] hover:border-gold/40 hover:bg-[#171717]',
                              isCancelled && 'opacity-60',
                              !matches && 'opacity-20'
                            );

                            const headerColor = isCancelled ? 'text-red-400' : 'text-gold';
                            const status = isCompleted
                              ? { label: 'Completato', dot: 'bg-[#f3e6c8]', text: 'text-[#f3e6c8]' }
                              : isCancelled
                              ? { label: 'Annullato', dot: 'bg-red-400', text: 'text-red-300' }
                              : isNoShow
                              ? { label: 'Non presentato', dot: 'bg-amber-400', text: 'text-amber-300' }
                              : { label: 'Confermato', dot: 'bg-emerald-400', text: 'text-emerald-300' };

                            const starts = new Date(apt.starts_at);
                            const ends = new Date(apt.ends_at);
                            const startStr = getShopTimeString(starts);
                            const durationMins = differenceInMinutes(ends, starts);

                            return (
                              <button
                                key={apt.id}
                                type="button"
                                onClick={() => openEdit(apt)}
                                className={`flex w-full flex-col rounded-lg border p-2 text-left transition ${cardClass}`}
                              >
                                <span className={`text-[10px] font-bold flex items-center justify-between gap-1 w-full ${headerColor}`}>
                                  <span className="flex items-center gap-1">
                                    {startStr}
                                    {durationMins > 30 && (
                                      <span className="text-[10px] opacity-85 font-normal">({durationMins}m)</span>
                                    )}
                                  </span>
                                  {barberId === 'all' && (
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wide truncate max-w-[80px] ${
                                      isCompleted
                                        ? 'bg-emerald-500/20 text-emerald-300'
                                        : isCancelled
                                        ? 'bg-red-500/20 text-red-300'
                                        : 'bg-gold/20 text-gold'
                                    }`}>
                                      {barber?.name}
                                    </span>
                                  )}
                                </span>
                                <span className="truncate text-xs font-semibold text-white mt-1 flex items-center justify-between gap-1">
                                  <span className={cn('truncate', isCancelled && 'line-through')}>{apt.customer_name}</span>
                                  {apt.reminder_whatsapp_sent_at ? (
                                    <span className="shrink-0 rounded border border-emerald-500/40 bg-emerald-500/15 px-1 py-0.5 text-[10px] font-bold text-emerald-300" title="Cliente avvisato su WhatsApp">
                                      Avvisato
                                    </span>
                                  ) : apt.customer_phone && !isCancelled && !isCompleted ? (
                                    <span className="shrink-0 rounded border border-amber-500/30 bg-amber-500/15 px-1 py-0.5 text-[10px] font-bold text-amber-300" title="Da avvisare su WhatsApp">
                                      Da avvisare
                                    </span>
                                  ) : null}
                                </span>
                                <span className="truncate text-[10px] text-white/65">{service?.name}</span>
                                <span className={cn('mt-1 inline-flex items-center gap-1.5 text-[10px] font-semibold', status.text)}>
                                  <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} aria-hidden />
                                  {status.label}
                                </span>
                                {apt.customer_phone && (
                                  <span className="truncate text-[10px] text-white/60">{apt.customer_phone}</span>
                                )}
                              </button>
                            );
                          })}
                        </td>
                      );
                    }

                    if (cell.type === 'empty') {
                      return (
                        <td key={ci} className="border-l border-white/5 px-1 py-1">
                          <button
                            type="button"
                            onClick={() => openCreate(cell.day, cell.time)}
                            className="flex h-10 w-full items-center justify-center rounded-lg border border-dashed border-white/10 text-white/20 transition hover:border-gold/40 hover:bg-gold/5 hover:text-gold/60"
                            title="Aggiungi prenotazione"
                          >
                            <Plus size={14} />
                          </button>
                        </td>
                      );
                    }

                    return null;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-white/50">
          Altre prenotazioni della settimana
        </h3>
        <div className="space-y-2">
          {initialAppointments
            .filter((apt) => (barberId === 'all' || apt.barber_id === barberId) && apt.status !== 'confirmed')
            .map((apt) => {
              const service = apt.service as { name: string } | null;
              const statusColors: Record<string, string> = {
                completed: 'text-green-400',
                cancelled: 'text-red-400',
                no_show: 'text-white/55',
              };
              return (
                <div
                  key={apt.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#111] px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-medium">{apt.customer_name}</span>
                    <span className="mx-2 text-white/30">·</span>
                    <span className="text-white/60">
                      {format(new Date(apt.starts_at), 'd MMM', { locale: it })} alle {getShopTimeString(new Date(apt.starts_at))}
                    </span>
                    <span className="mx-2 text-white/30">·</span>
                    <span className="text-gold">{service?.name}</span>
                  </div>
                  <span className={`text-xs uppercase ${statusColors[apt.status] ?? ''}`}>{apt.status}</span>
                </div>
              );
            })}
          {initialAppointments.filter((apt) => (barberId === 'all' || apt.barber_id === barberId) && apt.status !== 'confirmed').length === 0 && (
            <p className="text-sm text-white/60">Nessuna prenotazione completata o disdetta in questa settimana.</p>
          )}
        </div>
      </div>

      {modalOpen && (
        <AdminAppointmentForm
          barbers={barbers}
          services={services}
          barberId={selectedAppointment?.barber_id || (barberId === 'all' ? (barbers[0]?.id ?? '') : barberId)}
          appointment={selectedAppointment}
          initialDate={prefillDate}
          initialTime={prefillTime}
          onClose={() => {
            setModalOpen(false);
            setSelectedAppointment(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}