import { ExternalLink, FileText } from 'lucide-react';
import { StatusBadge } from '@/components/hrd/status-badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { isImagePath, isPdfPath } from '@/lib/format';

export type PreviewAttachment = {
    url: string;
    title: string;
    subtitle?: string;
    status?: string;
    notes?: string | null;
};

/**
 * Displays an image or PDF supporting attachment directly in a modal dialog.
 */
export function AttachmentPreviewDialog({
    attachment,
    onOpenChange,
}: {
    attachment: PreviewAttachment | null;
    onOpenChange: (open: boolean) => void;
}) {
    const isImage = isImagePath(attachment?.url);
    const isPdf = isPdfPath(attachment?.url);

    return (
        <Dialog open={attachment !== null} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
                        <span>{attachment?.title ?? 'Bukti Pendukung'}</span>
                        {attachment?.status && (
                            <StatusBadge
                                kind="attendance"
                                value={attachment.status}
                            />
                        )}
                    </DialogTitle>
                    {attachment?.subtitle && (
                        <DialogDescription>
                            {attachment.subtitle}
                        </DialogDescription>
                    )}
                </DialogHeader>

                {attachment?.notes && (
                    <div className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                            Catatan:{' '}
                        </span>
                        {attachment.notes}
                    </div>
                )}

                {attachment && (
                    <div className="overflow-hidden rounded-lg border bg-muted/20">
                        {isImage ? (
                            <img
                                src={attachment.url}
                                alt={attachment.title}
                                className="mx-auto max-h-[60vh] w-full object-contain"
                            />
                        ) : isPdf ? (
                            <iframe
                                src={attachment.url}
                                title={attachment.title}
                                className="h-[60vh] w-full border-0"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-sm text-muted-foreground">
                                <FileText className="size-8" />
                                <p>
                                    Pratinjau tidak tersedia untuk format berkas
                                    ini. Silakan buka di tab baru.
                                </p>
                            </div>
                        )}
                    </div>
                )}

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        Tutup
                    </Button>
                    {attachment && (
                        <Button asChild>
                            <a
                                href={attachment.url}
                                target="_blank"
                                rel="noreferrer"
                            >
                                <ExternalLink className="size-4" />
                                Buka di Tab Baru
                            </a>
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
