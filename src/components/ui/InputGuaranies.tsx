"use client";

import { formatearMilesInput } from "@/lib/formatters";

interface InputGuaraniesProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange"
  > {
  value: string | number;
  onValueChange: (valorLimpio: string) => void;
}

export function InputGuaranies({
  value,
  onValueChange,
  ...props
}: InputGuaraniesProps) {
  const valorFormateado = formatearMilesInput(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const soloDigitos = e.target.value.replace(/\D/g, "");
    onValueChange(soloDigitos);
  };

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      value={valorFormateado}
      onChange={handleChange}
    />
  );
}