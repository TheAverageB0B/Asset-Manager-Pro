import { useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Camera, X, Image } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface FieldDef {
  id: number;
  label: string;
  fieldType: string;
  required: boolean;
  options?: string[] | null;
  placeholder?: string | null;
  applyTo: string;
  conditionalFieldId?: number | null;
  conditionalValue?: string | null;
}

interface Props {
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
  /** All current field values — used for conditional visibility check by the parent */
  className?: string;
  large?: boolean;
}

function compressImage(file: File, maxPx = 1200, quality = 0.75): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width, height } = img;
      if (width > maxPx || height > maxPx) {
        const ratio = Math.min(maxPx / width, maxPx / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export function DynamicField({ field, value, onChange, className, large }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const h = large ? "h-12 text-base" : "h-9 text-sm";

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file);
      onChange(compressed);
    } catch {
      onChange("");
    }
    e.target.value = "";
  };

  if (field.fieldType === "checkbox") {
    return (
      <div className={`flex items-center gap-3 ${className ?? ""}`}>
        <Switch
          checked={value === "true"}
          onCheckedChange={(v) => onChange(v ? "true" : "false")}
          id={`field-${field.id}`}
        />
        <Label htmlFor={`field-${field.id}`} className={large ? "text-base" : "text-sm"}>
          {field.label}
          {field.required && <span className="text-destructive ml-1">*</span>}
        </Label>
      </div>
    );
  }

  if (field.fieldType === "select" && field.options) {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className={`${h} ${className ?? ""}`}>
          <SelectValue placeholder="Select an option..." />
        </SelectTrigger>
        <SelectContent>
          {field.options.map((o) => (
            <SelectItem key={o} value={o}>{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (field.fieldType === "textarea") {
    return (
      <Textarea
        placeholder={field.placeholder ?? ""}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
        className={`${large ? "text-base" : "text-sm"} min-h-[80px] ${className ?? ""}`}
      />
    );
  }

  if (field.fieldType === "photo") {
    return (
      <div className={`space-y-2 ${className ?? ""}`}>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handlePhoto}
        />
        {value ? (
          <div className="relative group w-full max-w-xs">
            <img
              src={value}
              alt="Captured"
              className="w-full rounded-xl object-cover border border-border"
              style={{ maxHeight: 220 }}
            />
            <button
              type="button"
              onClick={() => onChange("")}
              className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <X className="h-4 w-4" />
            </button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 w-full"
              onClick={() => fileRef.current?.click()}
            >
              <Camera className="h-3.5 w-3.5 mr-1.5" /> Retake photo
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`w-full flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-xl text-muted-foreground hover:border-primary hover:text-primary transition-colors ${large ? "py-8" : "py-6"}`}
          >
            <Camera className={large ? "h-8 w-8" : "h-6 w-6"} />
            <span className={large ? "text-sm" : "text-xs"}>Tap to take photo or choose from gallery</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <Input
      type={field.fieldType === "number" ? "number" : field.fieldType === "date" ? "date" : "text"}
      placeholder={field.placeholder ?? ""}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={field.required}
      className={`${h} ${className ?? ""}`}
    />
  );
}

/** Returns true if a field should be shown given the current form values */
export function isFieldVisible(field: FieldDef, values: Record<number, string>): boolean {
  if (!field.conditionalFieldId) return true;
  const parentValue = values[field.conditionalFieldId] ?? "";
  if (!field.conditionalValue) return !!parentValue;
  // For checkboxes: "true"/"false" matching
  return parentValue === field.conditionalValue;
}

/** Render a labeled field with visibility gating */
export function FormField({
  field,
  value,
  onChange,
  values,
  large,
}: {
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
  values: Record<number, string>;
  large?: boolean;
}) {
  if (!isFieldVisible(field, values)) return null;

  if (field.fieldType === "checkbox") {
    return (
      <div className="py-0.5">
        <DynamicField field={field} value={value} onChange={onChange} large={large} />
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Label className={large ? "text-base font-medium" : "text-sm font-medium"}>
        {field.label}
        {field.required && <span className="text-destructive ml-1">*</span>}
      </Label>
      <DynamicField field={field} value={value} onChange={onChange} large={large} />
    </div>
  );
}
