"use client";

import { Trash2 } from "lucide-react";
import { Asset } from "../types";
import { Modal, buttonCls } from "@/components/ui";

type DeleteAssetModalProps = {
    asset: Asset | null;
    onCancel: () => void;
    onConfirm: () => void;
};

export default function DeleteAssetModal({
    asset,
    onCancel,
    onConfirm,
}: DeleteAssetModalProps) {
    if (!asset) return null;

    return (
        <Modal
            size="sm"
            title="Delete asset?"
            onClose={onCancel}
            footer={
                <>
                    <button
                        type="button"
                        onClick={onCancel}
                        className={buttonCls("secondary")}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={buttonCls("dangerSolid")}
                    >
                        Delete asset
                    </button>
                </>
            }
        >
            <div className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                    <Trash2 size={18} />
                </span>
                <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    Are you sure you want to delete{" "}
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                        {asset.name}
                    </span>
                    ? This action cannot be undone.
                </p>
            </div>
        </Modal>
    );
}