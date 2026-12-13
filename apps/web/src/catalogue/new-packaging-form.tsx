import { newPackagingSchema, type NewPackaging, type PackagingFormat } from '@ardoise/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { ApiError } from '../api/api-error.ts';
import { createPackaging } from '../api/packagings.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { SelectField } from '../ui/select-field.tsx';
import { packagingsQueryKey } from './packaging-query-key.ts';

interface NewPackagingFormProps {
  productId: string;
  formats: readonly PackagingFormat[];
  onClose: () => void;
}

export function NewPackagingForm({ productId, formats, onClose }: NewPackagingFormProps) {
  const [label, setLabel] = useState('');
  const [isChoiceMissing, setIsChoiceMissing] = useState(false);
  const queryClient = useQueryClient();
  const creation = useMutation({
    mutationFn: (newPackaging: NewPackaging) => createPackaging(productId, newPackaging),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: packagingsQueryKey(productId) });
      onClose();
    },
  });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = newPackagingSchema.safeParse({ label });
    setIsChoiceMissing(!result.success);
    if (result.success) {
      creation.mutate(result.data);
    }
  };

  const isAlreadyAdded = creation.error instanceof ApiError && creation.error.status === 409;
  const alreadyAddedError = isAlreadyAdded
    ? 'Ce conditionnement existe déjà pour ce produit'
    : null;

  return (
    <form noValidate onSubmit={handleSubmit} className="grid gap-3">
      <SelectField
        id="packagingLabel"
        label="Conditionnement"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
        error={isChoiceMissing ? 'Choisissez un conditionnement' : alreadyAddedError}
      >
        <option value="">Choisir…</option>
        {formats.map((format) => (
          <option key={format} value={format}>
            {format}
          </option>
        ))}
      </SelectField>
      {creation.isError && !isAlreadyAdded && (
        <Alert>Une erreur est survenue, réessayez plus tard</Alert>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit" isPending={creation.isPending}>
          {creation.isPending ? 'Ajout…' : 'Ajouter'}
        </Button>
      </div>
    </form>
  );
}
