import InputError from '@/components/input-error';
import { cn } from '@/lib/utils';

type RadioPillOption = {
    value: string;
    label: string;
};

type RadioPillGroupProps = {
    id: string;
    label: string;
    value: string;
    options: RadioPillOption[];
    onChange: (value: string) => void;
    required?: boolean;
    error?: string;
};

export function RadioPillGroup({
    id,
    label,
    value,
    options,
    onChange,
    required = false,
    error,
}: RadioPillGroupProps) {
    return (
        <div className="grid min-w-0 gap-2">
            <fieldset className="min-w-0">
                <legend className="text-sm leading-none font-medium select-none">
                    {label}
                    {required && (
                        <span className="ml-0.5 text-destructive">*</span>
                    )}
                </legend>
                <div
                    className={cn(
                        'mt-2 flex flex-wrap gap-2',
                        error && 'rounded-md',
                    )}
                >
                    {options.map((option) => {
                        const optionId = `${id}-${option.value}`;

                        return (
                            <label
                                key={option.value}
                                htmlFor={optionId}
                                className="cursor-pointer"
                            >
                                <input
                                    id={optionId}
                                    type="radio"
                                    name={id}
                                    value={option.value}
                                    checked={value === option.value}
                                    onChange={() => onChange(option.value)}
                                    required={required}
                                    className="peer sr-only"
                                />
                                <span
                                    className={cn(
                                        'inline-flex h-9 items-center rounded-md border border-input bg-transparent px-4 text-sm font-medium shadow-xs transition-[color,background-color,border-color,box-shadow] outline-none select-none',
                                        'hover:bg-accent hover:text-accent-foreground',
                                        'peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:hover:bg-primary/90',
                                        'peer-focus-visible:border-ring peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50',
                                        error &&
                                            'border-destructive dark:border-destructive',
                                    )}
                                >
                                    {option.label}
                                </span>
                            </label>
                        );
                    })}
                </div>
            </fieldset>
            <InputError message={error} />
        </div>
    );
}
