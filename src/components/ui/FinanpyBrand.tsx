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
    lg: "w-14 h-14 rounded-2xl",
  }[size];

  const textoSize = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-xl",
  }[size];

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {/* Logo oficial Agrofinanzas */}
      <div
        className={`${dimensiones} shrink-0 flex items-center justify-center shadow-md relative overflow-hidden bg-white p-0.5 ring-1 ring-white/20`}
      >
        <img
          src="/agrofinanzasicon.jpeg"
          alt="Agrofinanzas"
          className="w-full h-full object-contain rounded-[inherit]"
        />
      </div>

      <div className="leading-tight">
        <span
          className={`${textoSize} font-extrabold tracking-wide block ${
            darkBg ? "text-white" : "text-[#0058A8]"
          }`}
        >
          <span className={darkBg ? "text-[#47B527]" : "text-[#128A2A]"}>
            AGRO
          </span>
          FINANZAS
        </span>
        {showSubtitle && (
          <span
            className={`text-[10px] font-semibold uppercase tracking-widest block ${
              darkBg ? "text-blue-100/80" : "text-slate-500"
            }`}
          >
            Gestión y Cobranzas
          </span>
        )}
      </div>
    </div>
  );
}