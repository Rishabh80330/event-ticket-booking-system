import { Plus, RefreshCw } from 'lucide-react';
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

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Admin Event Management
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, update, delete upcoming events, and allocate additional seats.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void fetchEvents()}
              disabled={isLoading || anyMutationInFlight}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Refresh events</span>
            </button>

            {!isLoading && !loadError && events.length > 0 && formState.mode !== 'create' && (
              <button
                type="button"
                disabled={anyMutationInFlight}
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Create event</span>
              </button>
            )}
          </div>
        </div>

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
            className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-600 shadow-xs"
          >
            Loading upcoming events...
          </div>
        )}

        {!isLoading && loadError && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <AlertBanner variant="error" message={loadError} />
            <button
              type="button"
              onClick={() => void fetchEvents()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {!isLoading && !loadError && (
          <>
            <AlertBanner variant="success" message={actionSuccess} />
            <AlertBanner variant="error" message={actionError} />

            {events.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
                <h2 className="text-lg font-semibold text-slate-900">
                  No upcoming events scheduled
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Create your first upcoming event so attendees can discover and book tickets.
                </p>
                {formState.mode !== 'create' && (
                  <button
                    type="button"
                    disabled={anyMutationInFlight}
                    onClick={openCreateForm}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
