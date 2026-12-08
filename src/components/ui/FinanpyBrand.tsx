"use client";

export function FinanpyBrand({
  size = "md",
  showSubtitle = true,
  darkBg = true,
}: {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  darkBg?: boolean;
}) {
  const dimensiones = {
    sm: "w-8 h-8 rounded-lg",
    md: "w-10 h-10 rounded-xl",
    lg: "w-12 h-12 rounded-2xl",
  }[size];

  const textoSize = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-xl",
  }[size];

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {/* Isotipo con degradado oficial Azul Cobalto -> Verde Lima */}
      <div
        className={`${dimensiones} shrink-0 flex items-center justify-center shadow-md relative overflow-hidden`}
        style={{
          background:
            "linear-gradient(45deg, #09359A 0%, #0E699E 48%, #5FD136 100%)",
        }}
      >
        <svg
          viewBox="0 0 100 100"
          className="w-4/5 h-4/5 text-white"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Orbitas */}
          <path
            d="M22 68C14 63 18 52 32 42"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M64 26C77 20 86 22 85 31C84 42 66 58 44 68C32 73 23 73 21 67"
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M60 32C70 28 76 30 75 36C74 44 60 56 44 63"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Letra F estilizada */}
          <path
            d="M35 28H66V38H47V47H61V56H47V73L41 79L35 73V28Z"
            fill="currentColor"
          />
        </svg>
      </div>

      <div className="leading-tight">
        <span
          className={`${textoSize} font-extrabold tracking-wide block ${
            darkBg ? "text-white" : "text-[#082567]"
          }`}
        >
          FINAN<span className="text-[#5FD136]">PY</span>
        </span>
        {showSubtitle && (
          <span
            className={`text-[10px] font-semibold uppercase tracking-widest block ${
              darkBg ? "text-blue-200/80" : "text-slate-500"
            }`}
          >
            Cobranza Digital
          </span>
        )}
      </div>
    </div>
  );
}