import { FiCamera, FiVideo } from "react-icons/fi";
import { formatHoursShort } from "../../utils/workHours";
import { clockLabel } from "./rules";

const CLASH = { leave: "during their leave", meeting: "two meetings at once" };

/** The shoots and meetings that hold part of a day. Times only, no names. */
const Reservations = ({ list = [] }) =>
  list.length ? (
    <ul className="flex flex-wrap gap-1.5" data-testid="reservations">
      {list.map((item) => (
        <li
          key={`${item.kind}-${item.id}`}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            item.clash ? "bg-red-50 text-red-700" : "bg-sky-50 text-sky-700"
          }`}
        >
          {item.kind === "shoot" ? <FiCamera className="h-3 w-3" /> : <FiVideo className="h-3 w-3" />}
          {item.kind === "shoot"
            ? `Shoot, ${formatHoursShort(item.minutes)}`
            : `Meeting, ${clockLabel(item.from)} to ${clockLabel(item.to)}`}
          {item.clash ? `: ${CLASH[item.clash]}` : ""}
        </li>
      ))}
    </ul>
  ) : null;

export default Reservations;
