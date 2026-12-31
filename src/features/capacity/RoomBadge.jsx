import { roomLabel } from "./rules";

const TONES = {
  ok: "bg-emerald-50 text-emerald-700",
  full: "bg-red-50 text-red-700",
  leave: "bg-gray-100 text-gray-600",
  off: "bg-gray-100 text-gray-600",
};

/** A person's room on the work's due day, next to their name in a picker. */
const RoomBadge = ({ room }) =>
  room ? (
    <span
      data-room={room.code}
      className={`ml-2 flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONES[room.code]}`}
    >
      {roomLabel(room)}
    </span>
  ) : null;

export default RoomBadge;
