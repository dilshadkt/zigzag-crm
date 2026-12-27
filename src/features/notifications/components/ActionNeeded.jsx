import { useNavigate } from "react-router-dom";
import { FiChevronRight } from "react-icons/fi";

/** The "Needs your action" box (items from useActionItems). */
const ActionNeeded = ({ items, onNavigate }) => {
  const navigate = useNavigate();
  if (!items.length) return null;
  return (
    <div className="px-3 pt-3" data-testid="action-needed">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 overflow-hidden">
        <div className="px-3 pt-2.5 pb-1 text-[11px] font-bold uppercase tracking-wide text-amber-700">Needs your action</div>
        <ul>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    onNavigate?.();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-amber-100/60 transition-colors"
                >
                  <span className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center ${item.urgent ? "bg-red-100 text-red-600" : "bg-white text-amber-600"}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-semibold text-gray-900 truncate">{item.title}</span>
                    {item.sub && <span className={`block text-[11px] truncate ${item.urgent ? "text-red-600" : "text-gray-500"}`}>{item.sub}</span>}
                  </span>
                  {item.urgent && <span className="shrink-0 rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-600">Overdue</span>}
                  <FiChevronRight className="shrink-0 text-gray-400" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export default ActionNeeded;
