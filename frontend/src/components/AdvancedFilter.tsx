"use client";

import { useEffect, useState, type FormEvent } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { buttonCls, inputCls } from "@/components/ui";

export type FilterFieldDef = {
    key: string;
    label: string;
    placeholder?: string;
    type?: "text" | "select";
    options?: { label: string; value: string }[];
};

export type FilterValues = Record<string, string>;

type AdvancedFilterProps = {
    fields: FilterFieldDef[];
    values: FilterValues;
    onChange: (values: FilterValues) => void;
    className?: string;
};

export function matchFilterValues<T extends Record<string, unknown>>(
    item: T,
    values: FilterValues
): boolean {
    return Object.entries(values).every(([key, rawQuery]) => {
        const query = rawQuery.trim().toLowerCase();
        if (!query) return true;

        const rawVal = item[key];
        const target =
            rawVal === null || rawVal === undefined ? "" : String(rawVal).toLowerCase();

        if (target === "true" || target === "false") {
            return target === query;
        }

        return target.includes(query);
    });
}

export default function AdvancedFilter({
    fields,
    values,
    onChange,
    className = "",
}: AdvancedFilterProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [draft, setDraft] = useState<FilterValues>(values);

    // Dışarıdan filtreler temizlenirse (ör. empty state Clear butonu) taslağı da senkronla
    useEffect(() => {
        setDraft(values);
    }, [values]);

    const activeCount = Object.values(values).filter((v) => v.trim() !== "").length;

    const handleFieldChange = (key: string, value: string) => {
        setDraft((prev) => ({ ...prev, [key]: value }));
    };

    const handleApply = (e?: FormEvent) => {
        e?.preventDefault();
        onChange(draft);
    };

    const clearAll = () => {
        setDraft({});
        onChange({});
    };

    return (
        <div className={className}>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => setIsOpen((prev) => !prev)}
                    className={buttonCls(activeCount > 0 ? "primary" : "secondary")}
                >
                    <SlidersHorizontal size={15} />
                    Filters
                    {activeCount > 0 && (
                        <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-semibold">
                            {activeCount}
                        </span>
                    )}
                </button>
            </div>

            {isOpen && (
                <form
                    onSubmit={handleApply}
                    className="mt-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {fields.map((field) => (
                            <div key={field.key}>
                                <label
                                    htmlFor={`filter-${field.key}`}
                                    className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                                >
                                    {field.label}
                                </label>

                                {field.type === "select" ? (
                                    <select
                                        id={`filter-${field.key}`}
                                        value={draft[field.key] ?? ""}
                                        onChange={(e) =>
                                            handleFieldChange(field.key, e.target.value)
                                        }
                                        className={inputCls}
                                    >
                                        <option value="">All</option>
                                        {field.options?.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        id={`filter-${field.key}`}
                                        type="text"
                                        value={draft[field.key] ?? ""}
                                        onChange={(e) =>
                                            handleFieldChange(field.key, e.target.value)
                                        }
                                        placeholder={
                                            field.placeholder ||
                                            `Search ${field.label.toLowerCase()}...`
                                        }
                                        className={inputCls}
                                    />
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                        <button
                            type="button"
                            onClick={clearAll}
                            className={buttonCls("secondary")}
                        >
                            Clear
                        </button>
                        <button
                            type="submit"
                            className={buttonCls("primary")}
                        >
                            Apply
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}