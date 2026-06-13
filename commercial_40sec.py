#!/usr/bin/env python3
"""
40-second business commercial generator.

This script creates a polished text-based commercial video from your business copy.
It uses Pillow for graphics and MoviePy for video rendering.

Usage:
    pip install -r requirements.txt
    python commercial_40sec.py
    python commercial_40sec.py --voiceover   # optional TTS narration

Output:
    business_commercial_40sec.mp4
"""

import argparse
import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from moviepy.editor import AudioFileClip, VideoClip, concatenate_videoclips


# =========================
# Video settings
# =========================
WIDTH = 1920
HEIGHT = 1080
FPS = 30
OUTPUT_FILE = "business_commercial_40sec.mp4"
VOICEOVER_FILE = "voiceover.mp3"

# Brand colors
COLORS = {
    "black": "#050505",
    "dark": "#0B1026",
    "blue": "#122A5C",
    "gold": "#FFD700",
    "white": "#FFFFFF",
    "red": "#FF3B30",
    "green": "#2ED573",
}


# =========================
# 40-second commercial plan
# =========================
SCENES = [
    {
        "start": 0.0,
        "end": 3.0,
        "headline": "People judge your profile in seconds.",
        "body": "Your first impression decides trust.",
        "accent": COLORS["gold"],
        "bg1": COLORS["black"],
        "bg2": COLORS["blue"],
        "style": "spark",
    },
    {
        "start": 3.0,
        "end": 7.0,
        "headline": "Low followers = low trust.",
        "body": "Even if your work is valuable, people keep scrolling.",
        "accent": COLORS["red"],
        "bg1": "#180808",
        "bg2": "#4A0F15",
        "style": "warning",
    },
    {
        "start": 7.0,
        "end": 11.0,
        "headline": "Talent is not enough without visibility.",
        "body": "Great products and big ideas need attention.",
        "accent": COLORS["gold"],
        "bg1": "#07111F",
        "bg2": "#123C69",
        "style": "rocket",
    },
    {
        "start": 11.0,
        "end": 16.0,
        "headline": "Now imagine… 1 Million Followers.",
        "body": "Instantly trusted. Influential. Notice-worthy.",
        "accent": COLORS["gold"],
        "bg1": "#07111F",
        "bg2": "#3D2B00",
        "style": "million",
    },
    {
        "start": 16.0,
        "end": 21.0,
        "headline": "People follow you. Brands notice you.",
        "body": "High followers can mean stronger trust, bigger reach, and more revenue.",
        "accent": COLORS["green"],
        "bg1": "#061B13",
        "bg2": "#0F5C3A",
        "style": "growth",
    },
    {
        "start": 21.0,
        "end": 26.0,
        "headline": "AI-powered social proof.",
        "body": "Our AI Marketing Council helps grow your presence strategically.",
        "accent": COLORS["gold"],
        "bg1": "#050505",
        "bg2": "#1E1B4B",
        "style": "ai",
    },
    {
        "start": 26.0,
        "end": 31.0,
        "headline": "1M Followers — AED 9,900 / platform",
        "body": "Instagram • Facebook • LinkedIn • More",
        "accent": COLORS["gold"],
        "bg1": "#070A1F",
        "bg2": "#3A1C71",
        "style": "offer",
    },
    {
        "start": 31.0,
        "end": 35.0,
        "headline": "Fast-growth packages",
        "body": "10K Views → AED 25 | 1K Likes → AED 15 | Trial: 10K Followers → AED 99",
        "accent": COLORS["red"],
        "bg1": "#1A0505",
        "bg2": "#5C1515",
        "style": "trial",
    },
    {
        "start": 35.0,
        "end": 40.0,
        "headline": "Don't stay unnoticed.",
        "body": "Call +971 50 934 5869\nsocialgrowthauthority.netlify.app",
        "accent": COLORS["gold"],
        "bg1": "#050505",
        "bg2": "#122A5C",
        "style": "cta",
    },
]


VOICEOVER = (
    "Sir or Madam, people judge your profile in seconds. "
    "Low followers can mean low trust, even if your work is valuable. "
    "You may have talent, products, and big ideas, but without visibility, people keep scrolling. "
    "Now imagine one million followers. Your profile instantly looks trusted, influential, and worth noticing. "
    "People follow you. Brands notice you. "
    "High followers can mean stronger trust, bigger reach, and more revenue. "
    "It is not just numbers. It is AI-powered social proof. "
    "Our AI Marketing Council helps grow your presence strategically across Instagram, Facebook, LinkedIn, and more. "
    "One million followers: only 9,900 AED per platform. "
    "Plus: ten thousand views for 25 AED, one thousand likes for 15 AED. "
    "Trial offer: ten thousand followers for just 99 AED. "
    "People trust profiles that already look successful. "
    "Do not stay unnoticed. Call plus 971 50 934 5869 or visit social growth authority dot netlify app."
)


FONT_PATHS = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/Library/Fonts/Arial Bold.ttf",
    "/Library/Fonts/Arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/arial.ttf",
]


def hex_to_rgb(hex_color):
    hex_color = hex_color.lstrip("#")
    return tuple(int(hex_color[i : i + 2], 16) for i in (0, 2, 4))


def find_font(size=40, bold=False):
    for path in FONT_PATHS:
        if os.path.exists(path):
            if bold or "Bold" in path:
                return ImageFont.truetype(path, size)
    try:
        return ImageFont.truetype("arial.ttf", size)
    except Exception:
        return ImageFont.load_default()


def wrap_text(draw, text, font, max_width):
    words = text.split()
    lines = []
    current = ""

    for word in words:
        test = current + " " + word if current else word
        bbox = draw.textbbox((0, 0), test, font=font)
        if bbox[2] - bbox[0] <= max_width:
            current = test
        else:
            if current:
                lines.append(current)
            current = word

    if current:
        lines.append(current)

    return lines


def draw_centered_text(draw, text, center, max_width, font, fill, line_spacing=18):
    lines = wrap_text(draw, text, font, max_width)
    line_heights = []
    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=font)
        line_heights.append(bbox[3] - bbox[1])

    total_height = sum(line_heights) + line_spacing * (len(lines) - 1)
    y = center[1] - total_height // 2

    for line, height in zip(lines, line_heights):
        bbox = draw.textbbox((0, 0), line, font=font)
        text_width = bbox[2] - bbox[0]
        x = center[0] - text_width // 2
        draw.text((x, y), line, font=font, fill=fill)
        y += height + line_spacing


def create_gradient(bg1, bg2, t, width=WIDTH, height=HEIGHT):
    c1 = np.array(hex_to_rgb(bg1), dtype=np.uint8)
    c2 = np.array(hex_to_rgb(bg2), dtype=np.uint8)

    x = np.linspace(0, 1, width)
    y = np.linspace(0, 1, height)
    xx, yy = np.meshgrid(x, y)

    # Subtle animated diagonal movement
    wave = 0.05 * math.sin(t * 0.8)
    mix = np.clip(xx * 0.85 + yy * 0.15 + wave, 0, 1)
    mix = mix[:, :, None]

    img = (c1 * (1 - mix) + c2 * mix).astype(np.uint8)
    return Image.fromarray(img, mode="RGB")


def draw_decorations(draw, scene, t, width, height):
    accent = scene.get("accent", COLORS["gold"])
    style = scene.get("style", "")

    # Animated gold accent line
    line_y = height * 0.52
    line_len = int(width * 0.18)
    x1 = int(width * 0.18 + math.sin(t * 1.7) * 30)
    x2 = x1 + line_len
    draw.line((x1, line_y, x2, line_y), fill=accent, width=8)

    # Circles / particles
    for i in range(10):
        x = int((i * 217 + t * 60) % width)
        y = int((i * 139 + math.sin(t + i) * 25) % height)
        radius = 4 + (i % 3)
        draw.ellipse(
            (x - radius, y - radius, x + radius, y + radius),
            fill=accent,
        )

    if style == "million":
        # Big glowing number behind text
        draw.ellipse(
            (width * 0.12, height * 0.18, width * 0.88, height * 0.78),
            outline=accent,
            width=5,
        )
    elif style == "rocket":
        draw.text((width * 0.08, height * 0.15), "🚀", fill=accent, font=find_font(96))
    elif style == "ai":
        draw.text((width * 0.08, height * 0.15), "🤖", fill=accent, font=find_font(96))
    elif style == "trial":
        draw.text((width * 0.08, height * 0.15), "🔥", fill=accent, font=find_font(96))
    elif style == "cta":
        draw.text((width * 0.08, height * 0.15), "📞", fill=accent, font=find_font(96))


def make_frame(scene, t):
    duration = scene["end"] - scene["start"]
    progress = t / duration if duration else 0

    img = create_gradient(scene["bg1"], scene["bg2"], t)
    draw = ImageDraw.Draw(img)

    draw_decorations(draw, scene, t, WIDTH, HEIGHT)

    # Dark transparent card behind text
    card_x = int(WIDTH * 0.12)
    card_y = int(HEIGHT * 0.25)
    card_w = int(WIDTH * 0.76)
    card_h = int(HEIGHT * 0.42)

    # Slight zoom-in animation
    scale = 1.0 + 0.02 * progress
    card_x = int((WIDTH - card_w * scale) / 2)
    card_y = int((HEIGHT - card_h * scale) / 2)
    card_w = int(card_w * scale)
    card_h = int(card_h * scale)

    draw.rounded_rectangle(
        (card_x, card_y, card_x + card_w, card_y + card_h),
        radius=36,
        fill=(0, 0, 0, 130),
        outline=scene.get("accent", COLORS["gold"]),
        width=3,
    )

    headline_font = find_font(72, bold=True)
    body_font = find_font(42, bold=False)
    footer_font = find_font(30, bold=True)

    headline_color = (255, 255, 255)
    body_color = (230, 230, 230)
    accent = scene.get("accent", COLORS["gold"])

    headline = scene["headline"]
    body = scene["body"]

    # Special styling for the million-follower scene
    if scene["style"] == "million":
        headline_font = find_font(82, bold=True)
        body_font = find_font(44, bold=True)
        draw_centered_text(
            draw,
            headline,
            (WIDTH // 2, int(HEIGHT * 0.43)),
            int(WIDTH * 0.78),
            headline_font,
            headline_color,
        )
        draw_centered_text(
            draw,
            body,
            (WIDTH // 2, int(HEIGHT * 0.62)),
            int(WIDTH * 0.68),
            body_font,
            accent,
        )
    else:
        draw_centered_text(
            draw,
            headline,
            (WIDTH // 2, int(HEIGHT * 0.43)),
            int(WIDTH * 0.78),
            headline_font,
            headline_color,
        )
        draw_centered_text(
            draw,
            body,
            (WIDTH // 2, int(HEIGHT * 0.61)),
            int(WIDTH * 0.78),
            body_font,
            body_color,
        )

    # Footer
    footer = "AI Marketing Council | socialgrowthauthority.netlify.app"
    draw_centered_text(
        draw,
        footer,
        (WIDTH // 2, int(HEIGHT * 0.88)),
        int(WIDTH * 0.82),
        footer_font,
        accent,
        line_spacing=8,
    )

    return np.array(img)


def make_scene_clip(scene):
    duration = scene["end"] - scene["start"]

    def make_frame_fn(t):
        return make_frame(scene, t)

    return VideoClip(make_frame_fn, duration=duration)


def create_voiceover():
    try:
        from gtts import gTTS

        tts = gTTS(text=VOICEOVER, lang="en", slow=False)
        tts.save(VOICEOVER_FILE)
        print(f"Created voiceover: {VOICEOVER_FILE}")
        return VOICEOVER_FILE
    except Exception as e:
        print(f"Could not create voiceover: {e}")
        return None


def main():
    parser = argparse.ArgumentParser(description="Create a 40-second commercial video from text.")
    parser.add_argument("--voiceover", action="store_true", help="Add optional text-to-speech narration")
    args = parser.parse_args()

    print("Creating 40-second commercial video...")
    clips = [make_scene_clip(scene) for scene in SCENES]
    video = concatenate_videoclips(clips, method="compose")

    if args.voiceover:
        audio_path = create_voiceover()
        if audio_path:
            audio = AudioFileClip(audio_path)
            # Trim or pad audio to exactly 40 seconds
            if audio.duration > video.duration:
                audio = audio.subclip(0, video.duration)
            video = video.set_audio(audio)

    output_path = Path(OUTPUT_FILE)
    video.write_videofile(
        str(output_path),
        fps=FPS,
        codec="libx264",
        audio_codec="aac" if args.voiceover else None,
        temp_audiofile="temp-audio.m4a" if args.voiceover else "temp-audio.m4a",
        remove_temp=True,
        logger="bar",
    )

    print(f"Done! Video saved as: {output_path.resolve()}")


if __name__ == "__main__":
    main()
