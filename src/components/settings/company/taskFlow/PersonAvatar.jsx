import React, { useState } from "react";

const initials = (name) =>
  String(name || "")
    .split(/\s+/)
    .filter((part) => /[\p{L}\p{N}]/u.test(part))
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";

// A person shown as their picture (or initials); the name appears on hover or focus
const PersonAvatar = ({ name, photo, hint }) => {
  const [brokenPhoto, setBrokenPhoto] = useState("");
  const showPhoto = photo && photo !== brokenPhoto;

  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={hint ? `${name}, ${hint}` : name}
      className="group/avatar relative inline-flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
    >
      {showPhoto ? (
        <img
          src={photo}
          alt=""
          draggable={false}
          onError={() => setBrokenPhoto(photo)}
          className="w-7 h-7 rounded-full object-cover border border-gray-200"
        />
      ) : (
        <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold flex items-center justify-center">
          {initials(name)}
        </span>
      )}
      <span
        className="pointer-events-none absolute bottom-full left-0 z-20 mb-1.5 hidden whitespace-nowrap rounded-lg px-2 py-1 text-left shadow-lg group-hover/avatar:block group-focus-visible/avatar:block"
        style={{ background: "#0f172a", color: "#fff" }}
      >
        <span className="block text-[11px] font-bold">{name}</span>
        {hint && <span className="block text-[10px] opacity-70">{hint}</span>}
      </span>
    </span>
  );
};

export default PersonAvatar;
