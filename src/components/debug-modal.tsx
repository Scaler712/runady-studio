"use client";

import { useState } from "react";
import { Settings, Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useDebug } from "@/context/debug-context";

export function DebugModal() {
  const [open, setOpen] = useState(false);
  const { settings, togglePrefillData, toggleMockVideoGeneration } = useDebug();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="fixed top-4 right-4 z-50 bg-background/80 backdrop-blur-sm border border-border hover:bg-accent"
        >
          <Bug className="h-4 w-4" />
          <span className="sr-only">Debug Settings</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Debug Settings
          </DialogTitle>
          <DialogDescription>
            Configure debug options for development and testing.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <label className="text-sm font-medium">Pre-fill Form Data</label>
              <p className="text-xs text-muted-foreground">
                Auto-populate wizard fields with sample data
              </p>
            </div>
            <button
              onClick={togglePrefillData}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.prefillData ? "bg-[#C15F3C]" : "bg-[#F3F4F6]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.prefillData ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <label className="text-sm font-medium">
                Mock Video Generation
              </label>
              <p className="text-xs text-muted-foreground">
                Skip OpenAI calls, return mock video after 3s delay
              </p>
            </div>
            <button
              onClick={toggleMockVideoGeneration}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.mockVideoGeneration ? "bg-[#C15F3C]" : "bg-[#F3F4F6]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.mockVideoGeneration ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground mb-1">Current Status:</p>
          <ul className="space-y-1">
            <li>
              Form pre-fill:{" "}
              <span
                className={
                  settings.prefillData ? "text-green-500" : "text-muted-foreground"
                }
              >
                {settings.prefillData ? "ON" : "OFF"}
              </span>
            </li>
            <li>
              Mock video:{" "}
              <span
                className={
                  settings.mockVideoGeneration
                    ? "text-green-500"
                    : "text-muted-foreground"
                }
              >
                {settings.mockVideoGeneration ? "ON" : "OFF"}
              </span>
            </li>
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
