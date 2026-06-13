#!/usr/bin/env python3
"""
Create a video from text using Python and MoviePy.

Supported features:
- Text-to-slideshow (each sentence/paragraph becomes a slide)
- Text-to-speech (TTS) narration using built-in voices
- Background music/images
- Fade transitions between slides

Usage:
    pip install moviepy gTTS Pillow
    python create_text_video.py input_text.txt output_video.mp4
"""

import sys
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from moviepy.editor import (
    TextClip, AudioFileClip, VideoFileClip,
    concatenate_videoclips, CompositeVideoClip, ImageClip
)
from moviepy.audio.fx.all import audio_fadein, audio_fadeout


# ============ Configuration ============

# Colors
BACKGROUND_COLOR = (0, 0, 0)   # Black background
TEXT_COLOR = (255, 255, 255)    # White text
ACCENT_COLOR = (255, 215, 0)     # Gold accent

# Dimensions (16:9 aspect ratio, Full HD)
WIDTH = 1920
HEIGHT = 1080
FPS = 30

# Font settings - uses system default fonts if available
FONT_SIZE = 64
FONT_PATHS = [
    # macOS
    "/System/Library/Fonts/Helvetica.ttc",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/Library/Fonts/Arial.ttf",
    # Linux
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    # Windows
    "C:/Windows/Fonts/arial.ttf",
    "C:/Windows/Fonts/segoeui.ttf",
    "C:/Windows/Fonts/tahoma.ttf",
]

# Timing
DEFAULT_SLIDE_DURATION = 4.0     # seconds per slide
TRANSITION_DURATION = 0.8        # seconds for fade transition


# ========================================

def find_font():
    """Find a valid system font for text rendering."""
    for font_path in FONT_PATHS:
        if os.path.exists(font_path):
            return font_path
    # If no font found, return None (PIL will use default)
    return None


def create_text_slide(text, duration, width=WIDTH, height=HEIGHT,
                       font_size=FONT_SIZE, bg_color=BACKGROUND_COLOR,
                       text_color=TEXT_COLOR):
    """Create a text slide as a video clip."""
    # Use MoviePy's built-in TextClip (requires ImageMagick)
    try:
        clip = TextClip(
            text,
            fontsize=font_size,
            color='white',
            font='helvetica',
            size=(int(width * 0.9), None),
            method='caption',
            align='center',
            bg_color='black'
        ).set_duration(duration)
        return clip
    except Exception as e:
        # Fallback: Create PIL image and convert to clip
        return create_pil_text_slide(text, duration, width, height, font_size)


def create_pil_text_slide(text, duration, width, height, font_size=FONT_SIZE):
    """Create a text slide using Pillow if ImageMagick is not available."""
    # Create image with background
    img = Image.new('RGB', (width, height), BACKGROUND_COLOR)
    draw = ImageDraw.Draw(img)

    # Load font
    font_path = find_font()
    try:
        font = ImageFont.truetype(font_path, font_size) if font_path else ImageFont.load_default()
    except:
        font = ImageFont.load_default()

    # Wrap text to fit screen width
    lines = wrap_text(draw, text, font, int(width * 0.85))
    wrapped_text = '\n'.join(lines)

    # Calculate text position (centered)
    line_height = font_size + 10
    total_text_height = len(lines) * line_height
    y_start = (height - total_text_height) // 2

    # Draw each line
    for i, line in enumerate(lines):
        bbox = draw.textbbox((0, 0), line, font=font)
        text_width = bbox[2] - bbox[0]
        x = (width - text_width) // 2
        y = y_start + i * line_height
        draw.text((x, y), line, font=font, fill=TEXT_COLOR, align='center')

    # Convert PIL image to numpy array and create clip
    img_array = np.array(img)
    clip = ImageClip(img_array, duration=duration)
    return clip


def wrap_text(draw, text, font, max_width):
    """Wrap text to fit within max_width."""
    words = text.split()
    lines = []
    current_line = ""

    for word in words:
        test_line = current_line + " " + word if current_line else word
        bbox = draw.textbbox((0, 0), test_line, font=font)
        width = bbox[2] - bbox[0]

        if width <= max_width:
            current_line = test_line
        else:
            if current_line:
                lines.append(current_line)
            current_line = word

    if current_line:
        lines.append(current_line)

    return lines if lines else [text]


def create_tts_audio(text, output_path="temp_audio.mp3"):
    """Create TTS audio using gTTS (Google Text-to-Speech)."""
    try:
        from gtts import gTTS
        tts = gTTS(text=text, lang='en', slow=False)
        tts.save(output_path)
        return output_path
    except ImportError:
        return None
    except Exception as e:
        print(f"TTS Error: {e}")
        return None


def add_narration(video_clip, audio_path):
    """Sync video with TTS narration."""
    audio = AudioFileClip(audio_path)

    # Loop video if audio is longer
    if audio.duration > video_clip.duration:
        # Extend video by repeating last frame or slowing down
        from moviepy.editor import concatenate_videoclips, freeze
        # Simple approach: extend last frame
        extra_duration = audio.duration - video_clip.duration
        last_frame = video_clip.to_ImageClip(video_clip.duration - 0.1)
        extended = last_frame.set_duration(extra_duration)
        video_clip = concatenate_videoclips([video_clip, extended])
    else:
        # Trim or fade out audio
        audio = audio.subclip(0, video_clip.duration)

    # Add audio to video
    video_with_audio = video_clip.set_audio(audio)
    return video_with_audio


def create_video_from_text(input_text, output_file, enable_tts=False,
                            slide_duration=DEFAULT_SLIDE_DURATION):
    """
    Main function to create a video from text.

    Args:
        input_text: String text or path to .txt file
        output_file: Output video path (e.g., .mp4)
        enable_tts: Whether to add text-to-speech narration
        slide_duration: Duration per slide in seconds
    """
    print(f"Creating video: {output_file}")

    # Read text
    if os.path.isfile(input_text):
        with open(input_text, 'r', encoding='utf-8') as f:
            text = f.read()
        print(f"Loaded text from: {input_text}")
    else:
        text = input_text
        print(f"Using provided text ({len(text)} chars)")

    # Split into slides (by paragraph or sentence)
    paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
    if len(paragraphs) <= 1:
        # Fall back to sentence splitting
        import re
        sentences = re.split(r'(?<=[.!?]) +', text)
        slides = [s for s in sentences if s.strip()]
    else:
        slides = paragraphs

    print(f"Creating {len(slides)} slides...")

    # Create video clips for each slide
    video_clips = []
    for i, slide_text in enumerate(slides):
        print(f"  Slide {i+1}: {slide_text[:60]}...")
        clip = create_text_slide(slide_text, slide_duration)

        # Add fade in/out for transitions
        try:
            clip = clip.fadein(TRANSITION_DURATION).fadeout(TRANSITION_DURATION)
        except:
            pass  # MoviePy might not have fade methods depending on version

        video_clips.append(clip)

    # Concatenate all clips
    print("Concatenating clips...")
    final_video = concatenate_videoclips(video_clips, method="compose")

    # Add TTS if requested
    if enable_tts:
        print("Generating narration audio...")
        audio_file = create_tts_audio(text)
        if audio_file:
            print("Adding narration to video...")
            final_video = add_narration(final_video, audio_file)
            # Cleanup temp audio
            os.remove(audio_file)
        else:
            print("TTS not available (install gTTS: pip install gtts)")

    # Write output
    print(f"Rendering to {output_file}...")
    final_video.write_videofile(
        output_file,
        fps=FPS,
        codec='libx264',
        audio_codec='aac',
        temp_audiofile='temp-audio.m4a',
        remove_temp=True
    )

    print(f"✅ Video created: {os.path.abspath(output_file)}")
    return output_file


# ========================================
# Alternative: Pure ffmpeg approach (no Python dependencies beyond subprocess)

def create_video_ffmpeg(text, output_file="output.mp4", duration=4.0):
    """
    Alternative using ffmpeg directly.
    Requires ffmpeg installed on system.
    """
    import subprocess

    # Create text file for drawtext
    temp_text_file = "/tmp/ffmpeg_text.txt"
    with open(temp_text_file, 'w', encoding='utf-8') as f:
        f.write(text)

    # Generate color video with text overlay
    # This is a simplified example - may need tweaking per OS
    cmd = [
        'ffmpeg',
        '-y',
        '-f', 'lavfi',
        '-i', f'color=c=black:s={WIDTH}x{HEIGHT}:d={duration}',
        '-vf',
        f"drawtext=textfile='{temp_text_file}':fontcolor=white:fontsize={FONT_SIZE}:x=(w-text_w)/2:y=(h-text_h)/2",
        '-c:v', 'libx264',
        '-t', str(duration),
        output_file
    ]

    try:
        subprocess.run(cmd, check=True)
        print(f"Video created: {output_file}")
        return output_file
    except FileNotFoundError:
        print("ffmpeg not found. Install with: brew install ffmpeg (macOS) or apt-get install ffmpeg (Linux)")
    except subprocess.CalledProcessError as e:
        print(f"ffmpeg error: {e}")
    return None


# ========================================
# Example usage / main entry point

if __name__ == "__main__":
    if len(sys.argv) < 2:
        # Demo mode: create a sample video
        sample_text = (
            "The quick brown fox jumps over the lazy dog.\n\n"
            "This is a demonstration of text-to-video conversion.\n\n"
            "Each paragraph becomes a slide with fade transitions.\n\n"
            "You can add TTS narration, background music, and custom styling.\n\n"
            "Programmatic video creation with Python!"
        )
        print("No input provided. Creating demo video with sample text...")
        create_video_from_text(sample_text, "text_video_demo.mp4", enable_tts=False)
    elif len(sys.argv) >= 3:
        # File mode: create_video_from_text <input.txt> <output.mp4> [tts]
        input_path = sys.argv[1]
        output_path = sys.argv[2]
        enable_tts = len(sys.argv) > 3 and sys.argv[3].lower() == 'tts'
        create_video_from_text(input_path, output_path, enable_tts)
    else:
        print("Usage: python create_text_video.py <input.txt> <output.mp4> [tts]")
        print("       python create_text_video.py # demo mode")
