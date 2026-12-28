import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';
    const label = isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap';

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(className)}
            onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
            title={label}
            aria-label={label}
        >
            {isDark ? <Sun /> : <Moon />}
        </Button>
    );
}
