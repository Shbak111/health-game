import json
import numpy as np
from pathlib import Path
import cv2
from PIL import Image

BASE_DIR = Path("C:/Users/SSAFY/Desktop/e202/S12P11E202/ML")
JSON_PATH = BASE_DIR / "data/truth_values/exercise_templates.json"
GIF_PATH = BASE_DIR / "data/gifs/refactored"

def get_gif_frames(gif_path):
   frames = []
   try:
       gif = Image.open(gif_path)
       for frame_idx in range(gif.n_frames):
           gif.seek(frame_idx)
           rgb_frame = Image.new("RGB", gif.size, (255, 255, 255))
           rgb_frame.paste(gif, mask=gif.convert('RGBA').split()[3])
           opencv_frame = cv2.cvtColor(np.array(rgb_frame), cv2.COLOR_RGB2BGR)
           frames.append(opencv_frame)
       return frames
   except Exception as e:
       print(f"Error loading GIF: {str(e)}")
       return None

def load_and_analyze_exercise(exercise_name):
   with open(JSON_PATH, 'r') as f:
       templates = json.load(f)
   
   gif_path = GIF_PATH / f"{exercise_name.lower()}_10.gif"
   frames = get_gif_frames(str(gif_path))
   
   if frames:
       print(f"\n{exercise_name}:")
       print(f"Total frames: {len(frames)}")
       print(f"Frame size: {frames[0].shape}")
       
       while True:
            for frame in frames:
                cv2.imshow(exercise_name, frame)
                if cv2.waitKey(30) & 0xFF == ord('q'):  # q를 누르면 종료
                    cv2.destroyAllWindows()
                    return

if __name__ == "__main__":
   load_and_analyze_exercise("SQUAT")