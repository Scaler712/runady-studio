"use client";

import { useState } from "react";
import {
  Camera,
  Sun,
  Sparkles,
  Smartphone,
  Eye,
  Palette,
  Info,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Realism enhancement options
interface RealismSettings {
  // iPhone camera characteristics
  iphoneQuality: boolean;
  lensDistortion: number; // 0-100, subtle barrel distortion
  autoExposure: boolean;

  // Natural lighting imperfections
  lightingVariation: number; // 0-100, how uneven the lighting is
  ambientLight: boolean;
  softShadows: boolean;

  // Skin texture details
  skinTexture: number; // 0-100, pore visibility
  naturalBlemishes: boolean;
  subsurfaceScatter: boolean;

  // Color grading
  colorTemperature: number; // -50 to 50 (cool to warm)
  saturation: number; // 0-100
  filmGrain: number; // 0-100

  // Anti-AI-perfect look
  microExpressions: boolean;
  asymmetry: boolean;
  environmentalReflections: boolean;
}

interface RealismEnhancerProps {
  onSettingsChange: (modifiers: string[]) => void;
  initialSettings?: Partial<RealismSettings>;
}

const DEFAULT_SETTINGS: RealismSettings = {
  iphoneQuality: true,
  lensDistortion: 15,
  autoExposure: true,
  lightingVariation: 30,
  ambientLight: true,
  softShadows: true,
  skinTexture: 60,
  naturalBlemishes: true,
  subsurfaceScatter: true,
  colorTemperature: 10,
  saturation: 45,
  filmGrain: 10,
  microExpressions: true,
  asymmetry: true,
  environmentalReflections: false,
};

export function RealismEnhancer({
  onSettingsChange,
  initialSettings,
}: RealismEnhancerProps) {
  const [settings, setSettings] = useState<RealismSettings>({
    ...DEFAULT_SETTINGS,
    ...initialSettings,
  });

  // Convert settings to prompt modifiers
  const buildModifiers = (s: RealismSettings): string[] => {
    const modifiers: string[] = [];

    // iPhone camera characteristics
    if (s.iphoneQuality) {
      modifiers.push("shot on iPhone 13 Pro");
    }
    if (s.lensDistortion > 20) {
      modifiers.push("slight lens distortion");
    }
    if (s.autoExposure) {
      modifiers.push("natural auto-exposure");
    }

    // Natural lighting imperfections
    if (s.lightingVariation > 40) {
      modifiers.push("uneven natural lighting");
    } else if (s.lightingVariation > 20) {
      modifiers.push("slightly imperfect lighting");
    }
    if (s.ambientLight) {
      modifiers.push("ambient light bounce");
    }
    if (s.softShadows) {
      modifiers.push("soft natural shadows");
    }

    // Skin texture details
    if (s.skinTexture > 70) {
      modifiers.push("visible pores");
      modifiers.push("detailed skin texture");
    } else if (s.skinTexture > 40) {
      modifiers.push("natural skin texture");
    }
    if (s.naturalBlemishes) {
      modifiers.push("natural skin with subtle imperfections");
    }
    if (s.subsurfaceScatter) {
      modifiers.push("realistic skin with subsurface scattering");
    }

    // Color grading
    if (s.colorTemperature > 20) {
      modifiers.push("warm color temperature");
    } else if (s.colorTemperature < -20) {
      modifiers.push("cool color temperature");
    }
    if (s.saturation < 40) {
      modifiers.push("slightly desaturated");
    }
    if (s.filmGrain > 30) {
      modifiers.push("subtle film grain");
    }

    // Anti-AI-perfect look
    if (s.microExpressions) {
      modifiers.push("natural micro-expressions");
    }
    if (s.asymmetry) {
      modifiers.push("natural facial asymmetry");
    }
    if (s.environmentalReflections) {
      modifiers.push("environmental reflections in eyes");
    }

    // Always add these for authenticity
    modifiers.push("candid moment");
    modifiers.push("authentic feel");
    modifiers.push("no retouching");

    return modifiers;
  };

  const updateSetting = <K extends keyof RealismSettings>(
    key: K,
    value: RealismSettings[K]
  ) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    onSettingsChange(buildModifiers(newSettings));
  };

  return (
    <Card>
      <CardHeader className="py-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Eye className="h-4 w-4" />
          Realism Enhancer
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-5">
        {/* iPhone Camera Quality */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium">Camera Quality</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label className="text-xs text-gray-600">iPhone 13 Pro Quality</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="h-3 w-3 text-gray-400" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs max-w-[200px]">
                      Adds iPhone camera characteristics - the ideal quality
                      for AI influencer content that looks authentic.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Switch
              checked={settings.iphoneQuality}
              onCheckedChange={(v) => updateSetting("iphoneQuality", v)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-gray-600">Lens Distortion</Label>
              <span className="text-xs text-gray-400">{settings.lensDistortion}%</span>
            </div>
            <Slider
              value={[settings.lensDistortion]}
              onValueChange={([v]) => updateSetting("lensDistortion", v)}
              min={0}
              max={50}
              step={5}
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Subtle barrel distortion from phone lenses
            </p>
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs text-gray-600">Auto Exposure</Label>
            <Switch
              checked={settings.autoExposure}
              onCheckedChange={(v) => updateSetting("autoExposure", v)}
            />
          </div>
        </div>

        {/* Lighting Imperfections */}
        <div className="space-y-3 pt-2 border-t">
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium">Lighting</span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-gray-600">Lighting Variation</Label>
              <span className="text-xs text-gray-400">{settings.lightingVariation}%</span>
            </div>
            <Slider
              value={[settings.lightingVariation]}
              onValueChange={([v]) => updateSetting("lightingVariation", v)}
              min={0}
              max={80}
              step={5}
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Natural uneven lighting vs studio-perfect
            </p>
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs text-gray-600">Ambient Light Bounce</Label>
            <Switch
              checked={settings.ambientLight}
              onCheckedChange={(v) => updateSetting("ambientLight", v)}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs text-gray-600">Soft Natural Shadows</Label>
            <Switch
              checked={settings.softShadows}
              onCheckedChange={(v) => updateSetting("softShadows", v)}
            />
          </div>
        </div>

        {/* Skin Texture */}
        <div className="space-y-3 pt-2 border-t">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium">Skin Texture</span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-gray-600">Texture Detail</Label>
              <span className="text-xs text-gray-400">{settings.skinTexture}%</span>
            </div>
            <Slider
              value={[settings.skinTexture]}
              onValueChange={([v]) => updateSetting("skinTexture", v)}
              min={0}
              max={100}
              step={5}
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Pore visibility and skin detail
            </p>
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs text-gray-600">Natural Blemishes</Label>
            <Switch
              checked={settings.naturalBlemishes}
              onCheckedChange={(v) => updateSetting("naturalBlemishes", v)}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs text-gray-600">Subsurface Scattering</Label>
            <Switch
              checked={settings.subsurfaceScatter}
              onCheckedChange={(v) => updateSetting("subsurfaceScatter", v)}
            />
          </div>
        </div>

        {/* Color Grading */}
        <div className="space-y-3 pt-2 border-t">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium">Color Grading</span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-gray-600">Color Temperature</Label>
              <span className="text-xs text-gray-400">
                {settings.colorTemperature > 0 ? "Warm" : settings.colorTemperature < 0 ? "Cool" : "Neutral"} ({settings.colorTemperature})
              </span>
            </div>
            <Slider
              value={[settings.colorTemperature + 50]}
              onValueChange={([v]) => updateSetting("colorTemperature", v - 50)}
              min={0}
              max={100}
              step={5}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-xs text-gray-600">Film Grain</Label>
              <span className="text-xs text-gray-400">{settings.filmGrain}%</span>
            </div>
            <Slider
              value={[settings.filmGrain]}
              onValueChange={([v]) => updateSetting("filmGrain", v)}
              min={0}
              max={50}
              step={5}
            />
          </div>
        </div>

        {/* Anti-AI-Perfect */}
        <div className="space-y-3 pt-2 border-t">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium">Authenticity</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label className="text-xs text-gray-600">Natural Micro-expressions</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="h-3 w-3 text-gray-400" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs max-w-[200px]">
                      Adds subtle, natural micro-expressions instead of
                      perfectly posed expressions.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Switch
              checked={settings.microExpressions}
              onCheckedChange={(v) => updateSetting("microExpressions", v)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label className="text-xs text-gray-600">Facial Asymmetry</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="h-3 w-3 text-gray-400" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs max-w-[200px]">
                      Real faces have natural asymmetry. This removes the
                      AI-perfect symmetrical look.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Switch
              checked={settings.asymmetry}
              onCheckedChange={(v) => updateSetting("asymmetry", v)}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-xs text-gray-600">Eye Reflections</Label>
            <Switch
              checked={settings.environmentalReflections}
              onCheckedChange={(v) => updateSetting("environmentalReflections", v)}
            />
          </div>
        </div>

        {/* Preset Summary */}
        <div className="p-3 bg-gray-50 rounded-lg">
          <p className="text-xs font-medium text-gray-700 mb-1">Current Style</p>
          <p className="text-xs text-gray-500">
            {settings.iphoneQuality ? "iPhone quality" : "Professional camera"},{" "}
            {settings.lightingVariation > 40 ? "natural" : "balanced"} lighting,{" "}
            {settings.skinTexture > 60 ? "detailed" : "smooth"} skin texture,{" "}
            {settings.colorTemperature > 10 ? "warm" : settings.colorTemperature < -10 ? "cool" : "neutral"} tones
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
