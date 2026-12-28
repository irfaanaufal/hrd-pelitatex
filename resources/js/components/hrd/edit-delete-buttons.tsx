import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function EditDeleteButtons({
    onEdit,
    onDelete,
    canEdit = true,
    canDelete = true,
    compact = true,
}: {
    onEdit: () => void;
    onDelete: () => void;
    canEdit?: boolean;
    canDelete?: boolean;
    compact?: boolean;
}) {
    if (!canEdit && !canDelete) {
        return null;
    }

    if (compact) {
        return (
            <div className="flex justify-end gap-1">
                {canEdit && (
                    <Button
                        variant="ghost"
                        size="icon"
                        title="Ubah"
                        onClick={onEdit}
                    >
                        <Pencil />
                    </Button>
                )}
                {canDelete && (
                    <Button
                        variant="ghost"
                        size="icon"
                        title="Hapus"
                        onClick={onDelete}
                    >
                        <Trash2 className="text-destructive" />
                    </Button>
                )}
            </div>
        );
    }

    return (
        <div className="flex items-center gap-1.5">
            {canEdit && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 flex-1 text-xs"
                    onClick={onEdit}
                >
                    <Pencil className="size-3.5" />
                    Ubah
                </Button>
            )}
            {canDelete && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 flex-1 text-xs text-destructive hover:text-destructive"
                    onClick={onDelete}
                >
                    <Trash2 className="size-3.5" />
                    Hapus
                </Button>
            )}
        </div>
    );
}
