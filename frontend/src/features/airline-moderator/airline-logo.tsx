'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Image as ImageSquareIcon } from 'lucide-react';
import { toast } from 'sonner';
import { TrashIcon } from '@/components/icons/trash-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ImageUploadField } from '@/features/media/image-upload-field';
import { apiFetch } from '@/lib/api/client';
import type { AirlineProfile } from './types';

/**
 * FLT-01 / GEN-08: the airline logo has a strict one-file cap, so a replacement
 * requires deleting the current file first (the upload route rejects a second
 * logo with `UPLOAD_REJECTED`).
 */
export function AirlineLogoCard({ airline }: { airline: AirlineProfile }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const { ref, triggerProps } = useIconTrigger();

  const hasLogo = Boolean(airline.logoUrl);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiFetch(`/api/airlines/${airline.id}/logo`, { method: 'DELETE' });
      toast.success('Logo removed. You can upload a replacement now.');
      setConfirmOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The logo could not be removed.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle as="h2">Logo</CardTitle>
          <Badge variant={airline.isActive ? 'confirmed' : 'secondary'}>
            {airline.isActive ? 'Active' : 'Inactive'}
          </Badge>
        </div>
        <CardDescription>
          It appears next to your flights in search and on the public flight page.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-subtle/60">
            {hasLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded logo can be any backend origin.
              <img
                src={airline.logoUrl ?? ''}
                alt={`${airline.name} logo`}
                className="h-full w-full object-contain p-2"
              />
            ) : (
              <span className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                <ImageSquareIcon aria-hidden="true" className="size-6" />
                No logo yet
              </span>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm font-medium text-foreground">
              {airline.name}{' '}
              <span className="font-mono text-xs text-muted-foreground">{airline.code}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              JPEG or PNG, up to 5 MB. One logo per airline.
            </p>
            {hasLogo ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-1 gap-1.5"
                  onClick={() => setConfirmOpen(true)}
                  {...triggerProps}
                >
                  <TrashIcon ref={ref} duration={0.8} size={16} aria-hidden="true" className="size-4" />
                  Delete logo
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        {hasLogo ? (
          <p className="rounded-lg border border-dashed border-border bg-surface-subtle/40 px-3 py-2 text-xs text-muted-foreground">
            Delete the current logo before uploading a replacement; each airline keeps one logo
            file.
          </p>
        ) : (
          <ImageUploadField
            uploadUrl={`/api/airlines/${airline.id}/logo`}
            maxFiles={1}
            existingCount={0}
            label="Upload airline logo"
            onUploaded={() => {
              router.refresh();
            }}
          />
        )}

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete this logo?"
          description="Travelers will see the airline without a logo until you upload a new one. This cannot be undone."
          confirmLabel="Delete logo"
          isPending={deleting}
          onConfirm={handleDelete}
        />
      </CardContent>
    </Card>
  );
}
