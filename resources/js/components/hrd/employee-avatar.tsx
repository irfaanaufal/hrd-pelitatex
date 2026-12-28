import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

export function EmployeeAvatar({
    name,
    photoUrl,
    className,
}: {
    name: string;
    photoUrl?: string | null;
    className?: string;
}) {
    return (
        <Avatar className={cn('size-10', className)}>
            <AvatarImage src={photoUrl ?? undefined} alt={name} />
            <AvatarFallback className="bg-muted text-sm font-medium">
                {initials(name) || '?'}
            </AvatarFallback>
        </Avatar>
    );
}
