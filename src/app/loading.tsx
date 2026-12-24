import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="min-h-[65dvh] flex flex-col items-center justify-center p-6 animate-in fade-in duration-200">
      <div className="relative flex items-center justify-center mb-4">
        <div
          className="w-16 h-16 rounded-2xl p-[3px] shadow-lg"
          style={{
            background:
              "linear-gradient(135deg, #003B73 0%, #0058A8 55%, #47B527 100%)",
          }}
        >
          <div className="w-full h-full bg-white rounded-[13px] flex items-center justify-center overflow-hidden">
            <img
              src="/agrofinanzasicon.jpeg?v=1"
              alt="Agrofinanzas"
              className="w-10 h-10 object-contain"
            />
          </div>
        </div>
        <span className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-white shadow border border-slate-200 flex items-center justify-center">
          <Loader2 className="w-3.5 h-3.5 text-[#0058A8] animate-spin" />
        </span>
      </div>

      <p className="text-sm font-bold text-[#003B73]">Cargando módulo...</p>
      <p className="text-xs text-slate-500 mt-0.5">
        Sincronizando datos con Agrofinanzas
      </p>

      {/* Skeleton sutil */}
      <div className="w-full max-w-md mt-7 space-y-2.5">
        <div className="h-3 w-2/3 mx-auto bg-slate-200/80 rounded-full animate-pulse" />
        <div className="h-2.5 w-1/2 mx-auto bg-slate-200/60 rounded-full animate-pulse" />
      </div>
    </div>
  );
}