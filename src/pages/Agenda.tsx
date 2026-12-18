import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { BrandLoader } from "../components/BrandLoader";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ScheduleCalendar } from "../components/ScheduleCalendar";
import { useAuth } from "../context/AuthContext";
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  appointmentStatusLabel,
  appointmentTypeLabel,
  buildAvailableSlots,
  findNextAvailableSlot,
  formatSlotRange,
  formatSuggestedSlot,
  parseLocalDateInput,
  slotKeyOf,
  toLocalDateInput,
} from "../lib/agenda";
import { formatDateTime, fullName } from "../lib/format";
import {
  notifyAppointmentCancelled,
  notifyAppointmentCreated,
  notifyAppointmentUpdated,
} from "../lib/notifyAppointment";
import { supabase } from "../lib/supabase";
import type {
  Appointment,
  AppointmentStatus,
  AppointmentType,
  DoctorSchedule,
  Patient,
} from "../lib/types";

function withCurrentSlot(
  day: string,
  slots: { startsAt: Date; endsAt: Date; slotMinutes: number; occupied?: boolean }[],
  editing: Appointment | null,
) {
  if (!editing || !day) return slots;
  const startsAt = new Date(editing.starts_at);
  const endsAt = new Date(editing.ends_at);
  if (toLocalDateInput(startsAt) !== day) return slots;
  if (slots.some((slot) => slot.startsAt.getTime() === startsAt.getTime())) {
    return slots;
  }
  const slotMinutes = Math.max(
    1,
    Math.round((endsAt.getTime() - startsAt.getTime()) / 60000),
  );
  return [{ startsAt, endsAt, slotMinutes }, ...slots].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );
}

function statusBadgeClass(status: AppointmentStatus) {
  if (status === "completed") return "bg-teal/15 text-teal-dark";
  if (status === "absent") return "bg-gold/25 text-[#6d5420]";
  if (status === "cancelled") return "bg-line text-muted";
  return "bg-sage text-teal-dark";
}

function StrokeIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function actionIcon(
  kind: "edit" | "reschedule" | "done" | "absent" | "cancel" | "restore" | "delete",
) {
  if (kind === "edit") {
    return (
      <StrokeIcon>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </StrokeIcon>
    );
  }
  if (kind === "reschedule") {
    return (
      <StrokeIcon>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </StrokeIcon>
    );
  }
  if (kind === "done") {
    return (
      <StrokeIcon>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.5 2.5 2.5 4.5-5" />
      </StrokeIcon>
    );
  }
  if (kind === "absent") {
    return (
      <StrokeIcon>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
        <path d="m16 10 5 5M21 10l-5 5" />
      </StrokeIcon>
    );
  }
  if (kind === "cancel") {
    return (
      <StrokeIcon>
        <circle cx="12" cy="12" r="9" />
        <path d="m15 9-6 6M9 9l6 6" />
      </StrokeIcon>
    );
  }
  if (kind === "delete") {
    return (
      <StrokeIcon>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="M19 6l-1 14H6L5 6" />
        <path d="M10 11v6M14 11v6" />
      </StrokeIcon>
    );
  }
  return (
    <StrokeIcon>
      <path d="M3 12a9 9 0 1 0 2.2-5.8" />
      <path d="M3 4v5h5" />
    </StrokeIcon>
  );
}

function TurnoAction({
  label,
  kind,
  tone = "default",
  disabled,
  onClick,
}: {
  label: string;
  kind: "edit" | "reschedule" | "done" | "absent" | "cancel" | "restore" | "delete";
  tone?: "default" | "primary" | "danger";
  disabled?: boolean;
  onClick: () => void;
}) {
  const toneClass =
    tone === "primary"
      ? "border-transparent bg-teal text-white hover:bg-teal-dark"
      : tone === "danger"
        ? "border-danger/30 bg-white text-danger hover:bg-danger/5"
        : "border-line bg-white text-ink hover:bg-sage/60";
  return (
    <button
      type="button"
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${toneClass}`}
    >
      {actionIcon(kind)}
      {label}
    </button>
  );
}

function AppointmentActions({
  row,
  pending,
  onEdit,
  onDelete,
  onStatus,
}: {
  row: Appointment;
  pending: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onStatus: (status: AppointmentStatus) => void;
}) {
  const scheduled = row.status === "scheduled";
  const restoreLabel = row.status === "cancelled" ? "Reactivar" : "Confirmar";

  return (
    <div className="flex w-full flex-wrap items-end justify-start gap-x-4 gap-y-2 sm:w-auto sm:justify-end">
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          {scheduled ? "Resultado" : "Cambiar estado"}
        </p>
        <div className="flex flex-wrap justify-start gap-1.5 sm:justify-end">
          {row.status !== "completed" && (
            <TurnoAction
              label="Atendido"
              kind="done"
              tone={scheduled ? "primary" : "default"}
              disabled={pending}
              onClick={() => onStatus("completed")}
            />
          )}
          {row.status !== "absent" && (
            <TurnoAction
              label="Ausente"
              kind="absent"
              disabled={pending}
              onClick={() => onStatus("absent")}
            />
          )}
          {row.status !== "scheduled" && (
            <TurnoAction
              label={restoreLabel}
              kind="restore"
              tone="primary"
              disabled={pending}
              onClick={() => onStatus("scheduled")}
            />
          )}
          {row.status !== "cancelled" && (
            <TurnoAction
              label="Cancelar"
              kind="cancel"
              tone="danger"
              disabled={pending}
              onClick={() => onStatus("cancelled")}
            />
          )}
        </div>
      </div>
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          Turno
        </p>
        <div className="flex flex-wrap justify-start gap-1.5 sm:justify-end">
          {scheduled && (
            <TurnoAction
              label="Reprogramar"
              kind="reschedule"
              disabled={pending}
              onClick={onEdit}
            />
          )}
          <TurnoAction
            label="Editar"
            kind="edit"
            disabled={pending}
            onClick={onEdit}
          />
          <TurnoAction
            label="Eliminar"
            kind="delete"
            tone="danger"
            disabled={pending}
            onClick={onDelete}
          />
        </div>
      </div>
    </div>
  );
}

function errorMessage(err: unknown, fallback: string) {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === "object" && "message" in err) {
    const message = String((err as { message: unknown }).message ?? "");
    if (message) return message;
  }
  return fallback;
}

export function Agenda() {
  const { user } = useAuth();
  const [day, setDay] = useState(toLocalDateInput());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [formDay, setFormDay] = useState("");
  const [formBusy, setFormBusy] = useState<Appointment[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotKey, setSlotKey] = useState("");
  const [suggestionLabel, setSuggestionLabel] = useState<string | null>(null);
  const [appointmentType, setAppointmentType] =
    useState<AppointmentType>("control_salud");
  const [status, setStatus] = useState<AppointmentStatus>("scheduled");
  const [notes, setNotes] = useState("");
  const [overbook, setOverbook] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Appointment | null>(null);

  const dayStart = useMemo(() => new Date(`${day}T00:00:00`), [day]);

  const formDayStart = useMemo(
    () => (formDay ? parseLocalDateInput(formDay) : null),
    [formDay],
  );

  async function loadStatic() {
    if (!user) return;
    const [schedRes, patientsRes] = await Promise.all([
      supabase.from("doctor_schedules").select("*").eq("doctor_id", user.id),
      supabase
        .from("patients")
        .select("id, first_name, last_name, document_number")
        .order("last_name"),
    ]);
    if (schedRes.error) throw schedRes.error;
    if (patientsRes.error) throw patientsRes.error;
    setSchedules((schedRes.data as DoctorSchedule[]) ?? []);
    setPatients((patientsRes.data as Patient[]) ?? []);
  }

  async function loadDay(listDay = day) {
    if (!user) return;
    const listStart = new Date(`${listDay}T00:00:00`);
    const listEnd = new Date(listStart);
    listEnd.setDate(listEnd.getDate() + 1);

    const { data, error: appsError } = await supabase
      .from("appointments")
      .select("*, patient:patients(first_name, last_name, document_number)")
      .eq("doctor_id", user.id)
      .gte("starts_at", listStart.toISOString())
      .lt("starts_at", listEnd.toISOString())
      .order("starts_at");
    if (appsError) throw appsError;
    setAppointments((data as Appointment[]) ?? []);
  }

  async function refresh(listDay = day) {
    await Promise.all([loadStatic(), loadDay(listDay)]);
  }

  useEffect(() => {
    let active = true;
    if (!user) return;
    loadStatic().catch((err) => {
      if (active) setError(errorMessage(err, "No se pudo cargar."));
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setListLoading(false);
      return;
    }
    setListLoading(true);
    loadDay(day)
      .catch((err) => {
        if (active) setError(errorMessage(err, "No se pudo cargar."));
      })
      .finally(() => {
        if (active) setListLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, day]);

  useEffect(() => {
    let active = true;
    async function loadFormAvailability() {
      if (!user || !showForm || !patientId) {
        setFormBusy([]);
        setSuggestionLabel(null);
        return;
      }
      setSlotsLoading(true);
      try {
        const from = new Date();
        const to = new Date();
        to.setDate(to.getDate() + 42);
        const { data, error: busyError } = await supabase.rpc(
          "busy_slots_for_doctor",
          {
            p_doctor_id: user.id,
            p_from: from.toISOString(),
            p_to: to.toISOString(),
          },
        );
        if (busyError) throw busyError;
        if (!active) return;
        const editingStart =
          editing?.status === "scheduled"
            ? new Date(editing.starts_at).getTime()
            : null;
        const busyRows = (
          (data as { starts_at: string; ends_at: string }[]) ?? []
        )
          .filter(
            (item) =>
              editingStart == null ||
              new Date(item.starts_at).getTime() !== editingStart,
          )
          .map(
          (item, index) =>
            ({
              id: `busy-${index}`,
              doctor_id: user.id,
              patient_id: "",
              starts_at: item.starts_at,
              ends_at: item.ends_at,
              status: "scheduled",
              is_overbook: false,
              appointment_type: "demanda_espontanea",
              reason: null,
              notes: null,
              created_by: "",
              created_at: "",
              updated_at: "",
            }) satisfies Appointment,
        );
        setFormBusy(busyRows);
        if (editing || overbook) {
          setSuggestionLabel(null);
          return;
        }
        const next = findNextAvailableSlot(schedules, busyRows);
        if (next) {
          setFormDay(next.day);
          setSlotKey(slotKeyOf(next.slot));
          setSuggestionLabel(formatSuggestedSlot(next.day, next.slot));
        } else {
          setFormDay("");
          setSlotKey("");
          setSuggestionLabel(null);
        }
      } catch (err) {
        if (active) {
          setError(errorMessage(err, "No se pudieron cargar los horarios."));
        }
      } finally {
        if (active) setSlotsLoading(false);
      }
    }
    void loadFormAvailability();
    return () => {
      active = false;
    };
  }, [user, showForm, editing, overbook, patientId, schedules]);

  const allowOccupied = overbook || Boolean(editing?.is_overbook);

  const slots = useMemo(() => {
    if (!patientId || !formDayStart) return [];
    return withCurrentSlot(
      formDay,
      buildAvailableSlots(formDayStart, schedules, formBusy, {
        includeOccupied: allowOccupied,
      }),
      editing,
    );
  }, [patientId, formDay, formDayStart, schedules, formBusy, editing, allowOccupied]);

  function openCreate() {
    setEditing(null);
    setPatientId("");
    setFormDay("");
    setSlotKey("");
    setFormBusy([]);
    setSuggestionLabel(null);
    setAppointmentType("control_salud");
    setStatus("scheduled");
    setNotes("");
    setOverbook(false);
    setShowForm(true);
  }

  function openOverbook() {
    openCreate();
    setOverbook(true);
  }

  function openEdit(row: Appointment) {
    setEditing(row);
    setPatientId(row.patient_id);
    setFormDay(toLocalDateInput(new Date(row.starts_at)));
    setSlotKey(
      slotKeyOf({
        startsAt: new Date(row.starts_at),
        endsAt: new Date(row.ends_at),
      }),
    );
    setAppointmentType(row.appointment_type ?? "demanda_espontanea");
    setStatus(row.status);
    setNotes(row.notes ?? "");
    setOverbook(Boolean(row.is_overbook));
    setSuggestionLabel(null);
    setShowForm(true);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setPending(true);
    setError(null);
    try {
      if (editing) {
        if (!formDay || !slotKey) {
          throw new Error("Completá fecha y horario.");
        }
        const [starts, ends] = slotKey.split("|");
        const { error: updateError } = await supabase
          .from("appointments")
          .update({
            starts_at: starts,
            ends_at: ends,
            appointment_type: appointmentType,
            notes: notes.trim() || null,
            status,
            is_overbook: editing.is_overbook,
          })
          .eq("id", editing.id);
        if (updateError) throw updateError;
        if (status === "cancelled" && editing.status !== "cancelled") {
          notifyAppointmentCancelled(editing.id);
        } else {
          notifyAppointmentUpdated(editing.id);
        }
        setDay(formDay);
      } else {
        if (!patientId || !formDay || !slotKey) {
          throw new Error("Completá paciente, fecha y horario.");
        }
        const [starts, ends] = slotKey.split("|");
        const { data: created, error: insertError } = await supabase
          .from("appointments")
          .insert({
            doctor_id: user.id,
            patient_id: patientId,
            starts_at: starts,
            ends_at: ends,
            status: "scheduled",
            appointment_type: appointmentType,
            notes: notes.trim() || null,
            is_overbook: overbook,
            created_by: user.id,
          })
          .select("id")
          .single();
        if (insertError) throw insertError;
        if (created?.id) notifyAppointmentCreated(created.id);
        setDay(formDay);
      }
      const nextDay = formDay || day;
      setShowForm(false);
      await refresh(nextDay);
    } catch (err) {
      const raw = errorMessage(err, "No se pudo guardar el turno.");
      setError(
        raw.includes("appointments_one_scheduled_per_patient_doctor") ||
          raw.includes("duplicate key")
          ? "Este paciente ya tiene un turno pendiente con vos. Debe atenderse o cancelarse antes de asignar otro."
          : raw.includes("appointments_no_overlap") || raw.includes("exclusion")
            ? "Ese horario acaba de ocuparse. Elegí otro."
            : raw,
      );
    } finally {
      setPending(false);
    }
  }

  async function updateAppointmentStatus(
    row: Appointment,
    nextStatus: Appointment["status"],
  ) {
    setPending(true);
    setError(null);
    try {
      const { error: updateError } = await supabase
        .from("appointments")
        .update({ status: nextStatus })
        .eq("id", row.id);
      if (updateError) throw updateError;
      if (nextStatus === "cancelled") {
        notifyAppointmentCancelled(row.id);
      } else if (nextStatus === "scheduled" && row.status === "cancelled") {
        notifyAppointmentUpdated(row.id);
      }
      await refresh(day);
    } catch (err) {
      const raw = errorMessage(err, "No se pudo actualizar.");
      setError(
        raw.includes("appointments_one_scheduled_per_patient_doctor") ||
          raw.includes("duplicate key")
          ? "Este paciente ya tiene otro turno pendiente. Cancelalo o atendelo antes de reactivar este."
          : raw,
      );
    } finally {
      setPending(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setPending(true);
    setError(null);
    try {
      const { error: deleteError } = await supabase
        .from("appointments")
        .delete()
        .eq("id", deleteTarget.id);
      if (deleteError) throw deleteError;
      setDeleteTarget(null);
      if (editing?.id === deleteTarget.id) setShowForm(false);
      await refresh(day);
    } catch (err) {
      setError(errorMessage(err, "No se pudo eliminar el turno."));
    } finally {
      setPending(false);
    }
  }

  const dayLabel = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(dayStart);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal">
            Turnos
          </p>
          <h1 className="font-display mt-1 text-4xl">Turnos</h1>
          <p className="mt-2 text-sm capitalize text-muted">{dayLabel}</p>
        </div>
        {!showForm && (
          <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <input
              className="field w-full sm:w-auto"
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              aria-label="Fecha de la agenda"
            />
            <button type="button" className="btn-primary w-full sm:w-auto" onClick={openCreate}>
              Asignar turno
            </button>
            <button
              type="button"
              className="btn-ghost w-full border-gold/60 bg-gold/20 sm:w-auto"
              onClick={openOverbook}
            >
              Sobreturno
            </button>
          </div>
        )}
      </div>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {showForm && (
        <form onSubmit={onSubmit} className="card mb-6 grid gap-4 p-6">
          <h2 className="font-display text-2xl">
            {editing
              ? editing.is_overbook
                ? "Modificar sobreturno"
                : "Modificar turno"
              : overbook
                ? "Nuevo sobreturno"
                : "Nuevo turno"}
          </h2>
          {allowOccupied && !editing && (
            <p className="rounded-xl bg-gold/25 px-3 py-2 text-sm text-ink">
              El sobreturno usa un horario de tu agenda aunque ese lugar ya
              tenga un turno. Solo lo podés crear vos, desde acá.
            </p>
          )}
          {!editing ? (
            <label>
              <span className="field-label">1. Paciente</span>
              <select
                className="field"
                value={patientId}
                onChange={(e) => {
                  setPatientId(e.target.value);
                  setFormDay("");
                  setSlotKey("");
                  setSuggestionLabel(null);
                }}
                required
              >
                <option value="">Seleccionar...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p.first_name, p.last_name)} · {p.document_number}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="text-sm text-muted">
              {editing.patient
                ? fullName(editing.patient.first_name, editing.patient.last_name)
                : "Paciente"}
              {editing.patient?.document_number
                ? ` · Doc. ${editing.patient.document_number}`
                : ""}
            </p>
          )}
          <div>
            <span className="field-label">{editing ? "Fecha" : "2. Fecha"}</span>
            {suggestionLabel && (
              <p className="mb-3 rounded-xl bg-sage/60 px-3 py-2 text-sm text-teal-dark">
                Próximo disponible sugerido:{" "}
                <span className="font-semibold capitalize">{suggestionLabel}</span>
              </p>
            )}
            {editing && (
              <p className="mb-3 text-sm text-muted">
                Cambiá la fecha para reprogramar el turno. El horario actual se
                mantiene hasta que elijas otro.
              </p>
            )}
            <ScheduleCalendar
              value={formDay}
              schedules={schedules}
              disabled={!patientId || slotsLoading}
              onChange={(nextDay) => {
                setFormDay(nextDay);
                const dayDate = parseLocalDateInput(nextDay);
                const daySlots = withCurrentSlot(
                  nextDay,
                  buildAvailableSlots(dayDate, schedules, formBusy, {
                    includeOccupied: allowOccupied,
                  }),
                  editing,
                );
                const currentKey = editing
                  ? slotKeyOf({
                      startsAt: new Date(editing.starts_at),
                      endsAt: new Date(editing.ends_at),
                    })
                  : "";
                const keepCurrent = daySlots.some(
                  (slot) => slotKeyOf(slot) === currentKey,
                );
                setSlotKey(
                  keepCurrent
                    ? currentKey
                    : daySlots[0]
                      ? slotKeyOf(daySlots[0])
                      : "",
                );
              }}
            />
            {!patientId && (
              <p className="mt-2 text-sm text-muted">
                Elegí un paciente para ver los días habilitados.
              </p>
            )}
          </div>
          <label>
            <span className="field-label">
              {editing
                ? "Horario"
                : allowOccupied
                  ? "3. Horario de la agenda"
                  : "3. Horario disponible"}
            </span>
            <select
              className="field"
              value={slotKey}
              onChange={(e) => setSlotKey(e.target.value)}
              required
              disabled={!patientId || !formDay || slotsLoading}
            >
              <option value="">
                {!patientId
                  ? "Elegí un paciente primero"
                  : slotsLoading
                    ? "Cargando horarios..."
                    : !formDay
                      ? "Elegí una fecha"
                      : "Seleccionar..."}
              </option>
              {slots.map((slot) => {
                const key = slotKeyOf(slot);
                return (
                  <option key={key} value={key}>
                    {formatSlotRange(slot.startsAt, slot.endsAt)} (
                    {slot.slotMinutes} min)
                    {slot.occupied ? " · ocupado" : ""}
                  </option>
                );
              })}
            </select>
            {patientId && formDay && !slotsLoading && slots.length === 0 && (
              <p className="mt-2 text-sm text-muted">
                {allowOccupied
                  ? "Ese día no tiene horario de atención. Elegí un día de la agenda."
                  : "No hay huecos libres esa fecha. Elegí otro día habilitado."}
              </p>
            )}
          </label>
          <label>
            <span className="field-label">Tipo de turno</span>
            <select
              className="field"
              value={appointmentType}
              onChange={(e) =>
                setAppointmentType(e.target.value as AppointmentType)
              }
              required
            >
              {APPOINTMENT_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">Notas internas</span>
            <textarea
              className="field min-h-20"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          {editing && (
            <label>
              <span className="field-label">Estado</span>
              <select
                className="field"
                value={status}
                onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                required
              >
                {APPOINTMENT_STATUSES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" disabled={pending}>
              {pending
                ? "Guardando..."
                : editing
                  ? "Guardar"
                  : overbook
                    ? "Asignar sobreturno"
                    : "Asignar"}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setShowForm(false)}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="font-display text-2xl">Turnos del día</h2>
            <p className="text-sm text-muted">{appointments.length} registros</p>
          </div>
          <div className="divide-y divide-line">
            {listLoading && <BrandLoader compact label="Cargando turnos..." />}
            {!listLoading && appointments.length === 0 && (
              <p className="px-5 py-6 text-sm text-muted">
                No hay turnos cargados para esta fecha.
              </p>
            )}
            {!listLoading &&
              appointments.map((row) => (
              <div
                key={row.id}
                className={`flex flex-wrap items-start justify-between gap-3 px-5 py-4 ${
                  row.is_overbook ? "border-l-4 border-l-gold bg-gold/15" : ""
                }`}
              >
                <div>
                  <p className="font-semibold">
                    {formatDateTime(row.starts_at)}
                    <span className="ml-2 text-sm font-normal text-muted">
                      hasta{" "}
                      {new Intl.DateTimeFormat("es-AR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(row.ends_at))}
                    </span>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${statusBadgeClass(row.status)}`}
                    >
                      {appointmentStatusLabel(row.status)}
                    </span>
                    {row.is_overbook && (
                      <span className="ml-2 rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-ink">
                        Sobreturno
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-sm">
                    {row.patient
                      ? fullName(row.patient.first_name, row.patient.last_name)
                      : "Paciente"}
                    {row.patient?.document_number
                      ? ` · Doc. ${row.patient.document_number}`
                      : ""}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {appointmentTypeLabel(row.appointment_type)}
                  </p>
                </div>
                <AppointmentActions
                  row={row}
                  pending={pending}
                  onEdit={() => openEdit(row)}
                  onDelete={() => setDeleteTarget(row)}
                  onStatus={(status) => void updateAppointmentStatus(row, status)}
                />
              </div>
            ))}
          </div>
        </section>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        badge="Eliminar turno"
        title="¿Eliminás este turno?"
        message={
          deleteTarget
            ? `Se borra el registro del ${formatDateTime(deleteTarget.starts_at)}${
                deleteTarget.patient
                  ? ` de ${fullName(
                      deleteTarget.patient.first_name,
                      deleteTarget.patient.last_name,
                    )}`
                  : ""
              }. Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Sí, eliminar"
        pendingLabel="Eliminando..."
        danger
        pending={pending}
        onCancel={() => {
          if (!pending) setDeleteTarget(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
