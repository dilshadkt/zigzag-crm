import { FiVideo } from "react-icons/fi";

const DAY = { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" };
const TIME = { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" };

/** Meetings the person is invited to that fall in the leave: to move, or to hold without them. */
const MeetingsInLeave = ({ meetings = [] }) =>
  meetings.length ? (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5" data-testid="leave-meetings">
      <p className="text-xs font-semibold text-amber-800">
        {meetings.length === 1 ? "A meeting falls" : `${meetings.length} meetings fall`} in this leave. Move{" "}
        {meetings.length === 1 ? "it" : "them"} from the Meetings page, or go ahead without this person.
      </p>
      <ul className="mt-1.5 space-y-1">
        {meetings.map((meeting) => {
          const start = new Date(meeting.startAt);
          return (
            <li key={meeting._id} className="flex items-center gap-1.5 text-[11px] text-amber-800">
              <FiVideo className="h-3 w-3 flex-shrink-0" />
              {meeting.title}: {start.toLocaleDateString("en-GB", DAY)}, {start.toLocaleTimeString("en-US", TIME)} to{" "}
              {new Date(meeting.endAt).toLocaleTimeString("en-US", TIME)}
            </li>
          );
        })}
      </ul>
    </div>
  ) : null;

export default MeetingsInLeave;
