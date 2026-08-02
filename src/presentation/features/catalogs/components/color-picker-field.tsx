"use client";

import { Palette } from "lucide-react";
import { useId } from "react";

import { DEFAULT_CLASS_COLOR } from "@/config/colors";
import { getAccessibleClassPalette } from "@/domain/schedule/colors";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const SUGGESTED_CATALOG_COLORS = ["#315BE8", "#13845C", "#A96208", "#8B5CF6", "#C33D4C", "#0F766E"] as const;

export function ColorPickerField({ value, onChange, error, inheritedFrom = "el color predeterminado" }: { value: string; onChange: (value: string) => void; error?: string; inheritedFrom?: string }) {
  const id = useId();
  const effective = value || DEFAULT_CLASS_COLOR;
  const palette = getAccessibleClassPalette(effective);
  return <fieldset className="grid gap-3"><legend className="font-medium">Color</legend>
    <p className="text-sm text-muted-foreground">{value ? "Color configurado. Se usará como acento sin perjudicar la lectura." : `Color efectivo heredado de ${inheritedFrom}`}</p>
    <div className="flex flex-wrap gap-2" aria-label="Colores sugeridos">{SUGGESTED_CATALOG_COLORS.map((color) => <button key={color} type="button" aria-label={`Usar ${color}`} onClick={() => onChange(color)} className="size-11 rounded-full border-2 border-background ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" style={{ backgroundColor: color }} />)}</div>
    <div className="grid grid-cols-[auto_1fr] items-center gap-3"><Input id={`${id}-native`} type="color" value={effective} onChange={(event) => onChange(event.target.value.toUpperCase())} aria-label="Selector visual de color" className="size-11 p-1" /><div><Label htmlFor={`${id}-hex`}>Hexadecimal</Label><Input id={`${id}-hex`} value={value} onChange={(event) => onChange(event.target.value)} placeholder="#315BE8" aria-invalid={Boolean(error)} /></div></div>
    {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
    <div className="flex items-center gap-3 rounded-xl border p-3 shadow-sm" style={{ backgroundColor: palette.surface, borderColor: `${palette.accent}66`, boxShadow: `inset 4px 0 0 ${palette.accent}`, color: palette.foreground }}><span className="grid size-8 place-items-center rounded-full" style={{ backgroundColor: palette.accent, color: palette.accentText }}><Palette aria-hidden="true" className="size-4" /></span><span><span className="block text-sm font-semibold">Vista previa accesible</span><span className="block text-xs" style={{ color: palette.mutedForeground }}>El color identifica la tarjeta; el texto mantiene alto contraste.</span></span></div>
    <button type="button" onClick={() => onChange("")} className="min-h-11 w-fit text-sm font-medium text-primary underline-offset-4 hover:underline">Usar color heredado</button>
  </fieldset>;
}
