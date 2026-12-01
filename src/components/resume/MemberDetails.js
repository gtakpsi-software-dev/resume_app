import { CheckCircleIcon } from "@heroicons/react/24/outline";
import Tag from "@/components/ui/Tag";
import { FIELD_LABELS, PRIVATE_DETAILS, detailText } from "@/lib/directoryFields";

const HEADING = "mb-2 font-display text-xs uppercase tracking-[0.2em] text-muted";

function Facts({ keys, directory }) {
  const rows = keys.filter((key) => key !== "directorships" && detailText(key, directory[key]));
  if (!rows.length) return null;
  return (
    <dl className="space-y-1.5 text-sm">
      {rows.map((key) => (
        <div key={key} className="flex gap-3">
          <dt className="w-24 shrink-0 text-muted">{FIELD_LABELS[key]}</dt>
          <dd className="min-w-0 break-words text-ink">{detailText(key, directory[key])}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function MemberDetails({ member }) {
  if (!member) return null;
  const directory = member.directory || {};
  const directorships = directory.directorships || [];
  const privateKeys = PRIVATE_DETAILS.filter((key) => key in directory);
  const hasPrivate = privateKeys.some((key) => detailText(key, directory[key])) || directory.gtid;

  return (
    <div className="space-y-5">
      {member.openToOneOnOnes && (
        <p className="flex items-center gap-2 text-sm text-success">
          <CheckCircleIcon className="h-4 w-4" aria-hidden="true" />
          Open to 1:1s this semester
        </p>
      )}

      <Facts keys={["status", "house", "family", "hometown"]} directory={directory} />

      {directorships.length > 0 && (
        <div>
          <p className={HEADING}>Directorships</p>
          <div className="flex flex-wrap gap-2">
            {directorships.map((item) => (
              <Tag key={item}>{item}</Tag>
            ))}
          </div>
        </div>
      )}

      {hasPrivate && (
        <div className="rounded-2xl border border-line p-4">
          <p className={HEADING}>Admins only</p>
          <Facts keys={privateKeys} directory={directory} />
          {directory.gtid && <p className="mt-1.5 text-sm text-muted">GTID on file</p>}
        </div>
      )}
    </div>
  );
}
