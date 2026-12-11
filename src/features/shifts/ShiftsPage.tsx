import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronRight,
  Clock,
  FlaskConical,
  Loader2,
  RefreshCw,
} from "lucide-react";
import type { Shift, ShiftReport } from "@/types";
import { Page } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, Notice, PageHeader } from "@/components/ui/misc";
import { fetchShifts, rpcShiftSummary } from "@/data/api";
import { formatDate, formatDateTime, formatRM, formatTime } from "@/lib/format";
import { errorMessage } from "@/lib/supabase";
import { onResync } from "@/store/live";
import { useCurrentShift } from "@/store/shift";
import { useCurrentUser } from "@/store/session";
import { CloseShiftDialog } from "./CloseShiftDialog";
import { ShiftReportPanel } from "./ShiftReportPanel";

/** Shift history: the open shift, and every closed shift with its report */
export function ShiftsPage() {
  const user = useCurrentUser();
  const current = useCurrentShift();
  const [shifts, setShifts] = useState<Shift[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [viewing, setViewing] = useState<Shift | null>(null);
  // Kept outside the "open shift" card so the report stays visible after closing
  const [closing, setClosing] = useState<{ shift: Shift; key: number } | null>(
    null,
  );

  useEffect(() => onResync(() => setReload((n) => n + 1)), []);
  useEffect(() => {
    let cancelled = false;
    fetchShifts(current.sample)
      .then((list) => !cancelled && (setShifts(list), setError(null)))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
    // Refetch when a shift opens or closes (on any device)
  }, [current.sample, current.shift?.id, reload]);

  const closed = (shifts ?? []).filter((s) => s.status === "closed");

  return (
    <Page className="max-w-3xl space-y-5">
      <PageHeader
        title="Shifts"
        subtitle={
          user.role === "owner"
            ? "Open a shift before selling; close it at the end of the day to print the sales report."
            : "Open a shift before selling; close it at the end of the day. Shifts from the last 2 days are shown."
        }
        actions={
          <Button
            size="sm"
            variant="secondary"
            icon={<RefreshCw className="size-4" />}
            onClick={() => setReload((n) => n + 1)}
          >
            Refresh
          </Button>
        }
      />
      {current.sample && (
        <Notice tone="warning">
          <b>Training mode is on.</b> Showing training shifts only. Turn
          training mode off in Settings to see real shifts.
        </Notice>
      )}
      {current.missingSetup && <Notice tone="warning">{current.error}</Notice>}

      <Card className="p-4 sm:p-5">
        {current.shift ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-success/15 text-success-ink">
                {current.sample ? (
                  <FlaskConical className="size-5" />
                ) : (
                  <Clock className="size-5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-base font-semibold text-text">
                  Shift #{current.shift.shiftNo}{" "}
                  <Badge tone="success">Open</Badge>
                </div>
                <div className="text-xs text-muted">
                  Opened {formatDateTime(current.shift.openedAt)} by{" "}
                  {current.shift.openedByName} · Opening cash{" "}
                  {formatRM(current.shift.openingCash)}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button
                variant="secondary"
                onClick={() => setViewing(current.shift)}
              >
                Sales so far
              </Button>
              <Button
                variant="danger"
                onClick={() =>
                  current.shift &&
                  setClosing({ shift: current.shift, key: Date.now() })
                }
              >
                Close shift
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-raised text-muted">
                <Clock className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-base font-semibold text-text">
                  No shift open
                </div>
                <div className="text-xs text-muted">
                  Open a shift on the POS screen before you start selling.
                </div>
              </div>
            </div>
            <Link
              to="/pos"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              Open shift
            </Link>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Closed shifts"
          subtitle="Tap a shift to see or reprint its close report"
        />
        {error ? (
          <Notice tone="warning" className="m-4">
            Could not load shifts: {error}
          </Notice>
        ) : shifts === null ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted">
            <Loader2 className="mr-2 size-4 animate-spin" /> Loading…
          </div>
        ) : closed.length === 0 ? (
          <EmptyState
            icon={<Clock />}
            title="No closed shifts yet"
            description="Shifts appear here after they are closed."
          />
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {closed.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setViewing(s)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-hover sm:px-5"
                >
                  <span className="w-12 shrink-0 text-sm font-bold text-text tabular">
                    #{s.shiftNo}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-text">
                      {formatDate(s.openedAt)} · {formatTime(s.openedAt)}–
                      {s.closedAt ? formatTime(s.closedAt) : ""}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {s.openedByName}
                      {s.closedByName && s.closedByName !== s.openedByName
                        ? ` → ${s.closedByName}`
                        : ""}{" "}
                      · Opening {formatRM(s.openingCash)}
                      {s.countedCash !== undefined
                        ? ` · Counted ${formatRM(s.countedCash)}`
                        : ""}
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-subtle" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {closing && (
        <CloseShiftDialog
          key={closing.key}
          shift={closing.shift}
          open
          onClose={() => setClosing(null)}
        />
      )}
      {viewing && (
        <ShiftReportModal shift={viewing} onClose={() => setViewing(null)} />
      )}
    </Page>
  );
}

function ShiftReportModal({
  shift,
  onClose,
}: {
  shift: Shift;
  onClose: () => void;
}) {
  const [report, setReport] = useState<ShiftReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    rpcShiftSummary(shift.id)
      .then((r) => !cancelled && setReport(r))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [shift.id]);
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={`Shift #${shift.shiftNo}`}
      description={
        shift.status === "open" ? "Still open — sales so far" : "Close report"
      }
    >
      {error ? (
        <Notice tone="warning">Could not load the report: {error}</Notice>
      ) : !report ? (
        <div className="flex items-center justify-center py-10 text-sm text-muted">
          <Loader2 className="mr-2 size-4 animate-spin" /> Loading…
        </div>
      ) : (
        <ShiftReportPanel report={report} reprint={shift.status === "closed"} />
      )}
    </Modal>
  );
}
