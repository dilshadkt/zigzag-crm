import React from "react";
import Input from "../../../components/shared/Field/input";
import PrimaryButton from "../../../components/shared/buttons/primaryButton";
import { usePortalSignIn } from "../../../hooks/usePortalSignIn";
import logo from "../../../assets/icons/logo.svg";
import PortalIllustration from "./PortalIllustration";

const highlights = [
  "Track your leads and follow-ups in real time",
  "See campaign performance at a glance",
  "Stay in sync with your sales team",
];

const CheckIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 12l5 5L20 7" />
  </svg>
);

const PortalSignIn = () => {
  const { values, errors, touched, handleChange, handleSubmit, isSubmitting } =
    usePortalSignIn();

  return (
    <section className="w-full h-full bg-white grid grid-cols-1 lg:grid-cols-2 rounded-3xl overflow-hidden shadow-sm">
      {/* Illustration panel */}
      <div className="relative hidden lg:flex flex-col overflow-hidden bg-gradient-to-br from-[#3F8CFF] via-[#2F78F0] to-[#1F5FD1] px-10 py-8 xl:px-14 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.12] pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="relative flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
            <img src={logo} alt="" className="w-6 h-6 brightness-0 invert" />
          </span>
          <span className="text-xl font-bold tracking-tight">Woorkroom</span>
        </div>

        <div className="relative flex-1 min-h-0 flex flex-col justify-center gap-5 pb-4">
          <div
            className="w-full mx-auto"
            style={{ maxWidth: "min(480px, 36vh * 1.24)" }}
          >
            <PortalIllustration />
          </div>

          <div>
            <h2 className="text-3xl xl:text-[32px] font-bold leading-tight">
              Your growth, <br />
              all in one place.
            </h2>
            <ul className="mt-4 space-y-2.5">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 text-sm text-white/90"
                >
                  <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    <CheckIcon />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center overflow-y-auto bg-slate-50 lg:bg-white p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          <div className="flex lg:hidden items-center justify-center gap-3 mb-8">
            <span className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
              <img src={logo} alt="" className="w-7 h-7" />
            </span>
            <span className="text-xl font-bold text-[#3F8CFF]">Woorkroom</span>
          </div>

          <div className="mb-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 text-[#3F8CFF] text-xs font-semibold px-3 py-1">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              Secure client access
            </span>
            <h2 className="text-[28px] font-bold text-slate-900 mt-4">
              Welcome back
            </h2>
            <p className="text-slate-500 text-sm mt-2">
              Log in to view your projects, campaigns, and leads.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-5 bg-white lg:bg-transparent rounded-3xl lg:rounded-none p-5 lg:p-0 shadow-sm lg:shadow-none"
          >
            <Input
              name="username"
              value={values}
              touched={touched}
              onchange={handleChange}
              errors={errors}
              title="Portal Username"
              placeholder="Enter your username"
              className="bg-slate-50 border-slate-200 focus:bg-white focus:border-[#3F8CFF] transition-all"
            />

            <div className="space-y-1">
              <Input
                name="password"
                value={values}
                touched={touched}
                onchange={handleChange}
                errors={errors}
                title="Portal Password"
                type="password"
                placeholder="Enter your password"
                className="bg-slate-50 border-slate-200 focus:bg-white focus:border-[#3F8CFF] transition-all"
              />
              {errors.general && (
                <p className="text-red-500 text-xs font-medium pt-1">
                  {typeof errors.general === "string"
                    ? errors.general
                    : errors.general?.message || "An error occurred"}
                </p>
              )}
            </div>

            <div className="pt-2">
              <PrimaryButton
                loading={isSubmitting}
                type="submit"
                title="Secure Access"
                iconPosition="right"
                icon="/icons/arrowRight.svg"
                className="w-full h-12 text-white font-semibold shadow-lg shadow-blue-200 hover:bg-[#2F78F0] transition-colors"
              />
            </div>
          </form>

          <div className="mt-8 border-t border-slate-100 pt-5">
            <p className="text-slate-400 text-xs text-center leading-relaxed">
              This is a secure private gateway. If you have any trouble
              accessing your dashboard, please contact your account manager
              directly.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PortalSignIn;
