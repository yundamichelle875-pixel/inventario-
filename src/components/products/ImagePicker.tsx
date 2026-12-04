import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { getProductImageUrl, validateImage } from '@/services/storage';
import { Button } from '@/components/ui/Button';

interface ImagePickerProps {
  /** Ruta actual guardada en la base de datos */
  currentPath: string | null;
  /** Archivo nuevo seleccionado (aún no subido) */
  file: File | null;
  removed: boolean;
  onFileChange: (file: File | null) => void;
  onRemove: () => void;
  error?: string;
  onError: (message: string) => void;
}

export function ImagePicker({ currentPath, file, removed, onFileChange, onRemove, error, onError }: ImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shownUrl = preview ?? (!removed ? getProductImageUrl(currentPath) : null);

  const handleSelect = (f: File | undefined) => {
    if (!f) return;
    const err = validateImage(f);
    if (err) {
      onError(err);
      return;
    }
    onFileChange(f);
  };

  return (
    <div className={`image-picker ${error ? 'image-picker--error' : ''}`}>
      <span className="field__label">Imagen del producto</span>
      <div className="image-picker__body">
        <button
          type="button"
          className="image-picker__preview"
          onClick={() => inputRef.current?.click()}
          aria-label="Seleccionar imagen"
        >
          {shownUrl ? <img src={shownUrl} alt="Vista previa" /> : <ImagePlus size={26} />}
        </button>
        <div className="image-picker__actions">
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
            {shownUrl ? 'Cambiar imagen' : 'Subir imagen'}
          </Button>
          {shownUrl && (
            <Button variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={onRemove}>
              Quitar
            </Button>
          )}
          <p className="field__hint">JPG, PNG o WEBP. Máximo 2 MB.</p>
          {error && <p className="field__error">{error}</p>}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          handleSelect(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
