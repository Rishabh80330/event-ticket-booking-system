import { Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  updateEvent,
} from '../api/eventsApi';
import { getApiErrorMessage } from '../api/httpClient';
import { AdminEventCard } from '../components/admin/AdminEventCard';
import { AdminEventForm } from '../components/admin/AdminEventForm';
import { AppShell } from '../components/layout/AppShell';
import { AlertBanner } from '../components/ui/AlertBanner';
import type { EventDto, EventMutationPayload } from '../types/api';

type ActiveFormState =
  | { mode: 'closed' }
  | { mode: 'create' }
  | { mode: 'edit'; event: EventDto };

function parsePositiveIntegerInput(rawValue: string | undefined): number | null {
  const trimmed = (rawValue ?? '').trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return null;
  }

  return parsed;
}

function sortByDateTimeAscending(items: EventDto[]): EventDto[] {
  return [...items].sort(
    (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
  );
}

export default function AdminDashboardPage() {
  const [events, setEvents] = useState<EventDto[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formState, setFormState] = useState<ActiveFormState>({ mode: 'closed' });
  const [isSavingForm, setIsSavingForm] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [addingSeatsId, setAddingSeatsId] = useState<string | null>(null);

  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const loadRequestIdRef = useRef(0);
  const mutationInFlightRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchEvents = useCallback(async () => {
    const requestId = ++loadRequestIdRef.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const data = await listUpcomingEvents();
      if (!isMountedRef.current || requestId !== loadRequestIdRef.current) {
        return;
      }
      setEvents(data);
    } catch (err) {
      if (!isMountedRef.current || requestId !== loadRequestIdRef.current) {
        return;
      }
      setLoadError(getApiErrorMessage(err, 'Unable to load events. Please try again.'));
    } finally {
      if (isMountedRef.current && requestId === loadRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const openCreateForm = () => {
    setFormState({ mode: 'create' });
    setFormError(null);
    setActionError(null);
    setActionSuccess(null);
    setConfirmDeleteId(null);
  };

  const openEditForm = (event: EventDto) => {
    setFormState({ mode: 'edit', event });
    setFormError(null);
    setActionError(null);
    setActionSuccess(null);
    setConfirmDeleteId(null);
  };

  const handleFormSubmit = async (payload: EventMutationPayload) => {
    if (mutationInFlightRef.current || formState.mode === 'closed') {
      return;
    }

    mutationInFlightRef.current = true;
    ++loadRequestIdRef.current;
    setIsSavingForm(true);
    setFormError(null);
    setActionError(null);
    setActionSuccess(null);

    try {
      if (formState.mode === 'create') {
        const created = await createEvent(payload);
        if (!isMountedRef.current) {
          return;
        }
        setEvents((prev) => sortByDateTimeAscending([...prev, created]));
        setActionSuccess(`Event "${created.name}" created.`);
      } else {
        const updated = await updateEvent(formState.event.id, payload);
        if (!isMountedRef.current) {
          return;
        }
        setEvents((prev) =>
          sortByDateTimeAscending(prev.map((item) => (item.id === updated.id ? updated : item)))
        );
        setActionSuccess(`Event "${updated.name}" updated.`);
      }

      setFormState({ mode: 'closed' });
    } catch (err) {
      if (!isMountedRef.current) {
        return;
      }
      setFormError(getApiErrorMessage(err, 'Unable to save event. Please try again.'));
    } finally {
      mutationInFlightRef.current = false;
      if (isMountedRef.current) {
        setIsSavingForm(false);
      }
    }
  };

  const handleConfirmDelete = async (event: EventDto) => {
    if (mutationInFlightRef.current) {
      return;
    }

    mutationInFlightRef.current = true;
    ++loadRequestIdRef.current;
    setDeletingId(event.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      await deleteEvent(event.id);
      if (!isMountedRef.current) {
        return;
      }

      setEvents((prev) => prev.filter((item) => item.id !== event.id));
      if (formState.mode === 'edit' && formState.event.id === event.id) {
        setFormState({ mode: 'closed' });
      }
      setActionSuccess(`Event "${event.name}" deleted.`);
    } catch (err) {
      if (!isMountedRef.current) {
        return;
      }
      setActionError(getApiErrorMessage(err, 'Unable to delete event. Please try again.'));
    } finally {
      mutationInFlightRef.current = false;
      if (isMountedRef.current) {
        setConfirmDeleteId(null);
        setDeletingId(null);
      }
    }
  };

  const handleAddSeatsSubmit = async (submitEvent: FormEvent<HTMLFormElement>, event: EventDto) => {
    submitEvent.preventDefault();
    if (mutationInFlightRef.current) {
      return;
    }

    const seatsToAdd = parsePositiveIntegerInput(seatInputs[event.id]);
    if (seatsToAdd === null) {
      setActionError('Seats to add must be a positive whole integer of at least 1.');
      setActionSuccess(null);
      return;
    }

    mutationInFlightRef.current = true;
    ++loadRequestIdRef.current;
    setAddingSeatsId(event.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      const updated = await addEventSeats(event.id, seatsToAdd);
      if (!isMountedRef.current) {
        return;
      }

      setEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setSeatInputs((prev) => ({ ...prev, [event.id]: '' }));
      setActionSuccess(
        `Added ${seatsToAdd} ${seatsToAdd === 1 ? 'seat' : 'seats'} to ${updated.name} (${updated.seatsAvailable} total available).`
      );
    } catch (err) {
      if (!isMountedRef.current) {
        return;
      }
      setActionError(getApiErrorMessage(err, 'Unable to add seats. Please try again.'));
    } finally {
      mutationInFlightRef.current = false;
      if (isMountedRef.current) {
        setAddingSeatsId(null);
      }
    }
  };

  const anyMutationInFlight = isSavingForm || deletingId !== null || addingSeatsId !== null;
  const totalOpenSeats = events.reduce((sum, item) => sum + item.seatsAvailable, 0);
  const activeCategoriesCount = new Set(
    events.map((item) => item.category.trim().toLowerCase()).filter(Boolean)
  ).size;

  return (
    <AppShell>
      <div className="w-full min-w-0 space-y-5 sm:space-y-6">
        <header className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#EAE7F0] bg-[#F7F6FC] bg-gradient-to-br from-[#F7F6FC] via-[#F1EBFF]/60 to-[#FFFFFF] p-4 text-[#171717] shadow-xs sm:rounded-3xl sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6D35D4]/20 bg-[#F1EBFF] px-3 py-1 text-xs font-semibold text-[#6D35D4]">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Organizer Operations</span>
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[#171717] sm:text-3xl">
                Admin Event Management
              </h1>
              <p className="text-sm text-[#666477]">
                Create, update, delete upcoming events, and allocate additional seats.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void fetchEvents()}
                disabled={isLoading || anyMutationInFlight}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D5CFE3] bg-white px-4 py-2 text-sm font-medium text-[#171717] transition-colors hover:border-[#6D35D4]/45 hover:bg-[#F7F6FC] disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4 text-[#666477]" strokeWidth={1.85} aria-hidden="true" />
                <span>Refresh events</span>
              </button>

              {!isLoading && !loadError && events.length > 0 && formState.mode !== 'create' && (
                <button
                  type="button"
                  disabled={anyMutationInFlight}
                  onClick={openCreateForm}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5726B8] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Create event</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {!isLoading && !loadError && (
          <section aria-label="Catalog overview" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#EAE7F0] bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#666477]">
                Upcoming events
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#171717]">
                {events.length}
              </p>
            </div>

            <div className="rounded-2xl border border-[#6D35D4]/20 bg-[#F1EBFF]/65 p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6D35D4]">
                Open seats
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#171717]">
                {totalOpenSeats}
              </p>
            </div>

            <div className="rounded-2xl border border-[#EAE7F0] bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#666477]">
                Active categories
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#171717]">
                {activeCategoriesCount}
              </p>
            </div>
          </section>
        )}

        {formState.mode !== 'closed' && (
          <AdminEventForm
            key={formState.mode === 'edit' ? formState.event.id : 'create'}
            mode={formState.mode}
            initialEvent={formState.mode === 'edit' ? formState.event : null}
            isSubmitting={isSavingForm}
            serverError={formError}
            onSubmit={(payload) => void handleFormSubmit(payload)}
            onCancel={() => {
              setFormState({ mode: 'closed' });
              setFormError(null);
            }}
            onClearServerError={() => setFormError(null)}
          />
        )}

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center text-sm text-[#666477] shadow-xs"
          >
            Loading upcoming events...
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-3xl border border-[#EAE7F0] bg-white p-6 shadow-xs">
            <AlertBanner variant="error" message={loadError} />
            <button
              type="button"
              onClick={() => void fetchEvents()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#5726B8]"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {!isLoading && !loadError && (
          <>
            <AlertBanner variant="success" message={actionSuccess} />
            <AlertBanner variant="error" message={actionError} />

            {events.length === 0 ? (
              <div className="rounded-3xl border border-[#EAE7F0] bg-[#F7F6FC] px-6 py-12 text-center shadow-xs">
                <h2 className="text-lg font-bold text-[#171717]">
                  No upcoming events scheduled
                </h2>
                <p className="mt-1.5 text-sm text-[#666477]">
                  Create your first upcoming event so attendees can discover and book tickets.
                </p>
                {formState.mode !== 'create' && (
                  <button
                    type="button"
                    disabled={anyMutationInFlight}
                    onClick={openCreateForm}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#6D35D4] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5726B8] disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>Create event</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {events.map((event) => (
                  <AdminEventCard
                    key={event.id}
                    event={event}
                    seatInputValue={seatInputs[event.id] ?? ''}
                    isConfirmingDelete={confirmDeleteId === event.id}
                    isDeletingThis={deletingId === event.id}
                    isAddingSeatsThis={addingSeatsId === event.id}
                    anyMutationInFlight={anyMutationInFlight}
                    onEdit={openEditForm}
                    onRequestDelete={(eventId) => {
                      setConfirmDeleteId(eventId);
                      setActionError(null);
                    }}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={(target) => void handleConfirmDelete(target)}
                    onSeatInputChange={(eventId, value) => {
                      setSeatInputs((prev) => ({
                        ...prev,
                        [eventId]: value,
                      }));
                      setActionError(null);
                    }}
                    onAddSeatsSubmit={(submitEvent, target) =>
                      void handleAddSeatsSubmit(submitEvent, target)
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
