import os
from pathlib import Path
import numpy as np
import json
import mediapipe as mp
from PIL import Image
import cv2
from fastdtw import fastdtw
from scipy.spatial.distance import euclidean
from typing import List, Dict, Tuple

# 운동별 키포인트 및 각도 정의
EXERCISE_KEYPOINTS = {
  'BURPEE': {
      'keypoints': [
          'NOSE',                          # 0
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
          'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
          'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
          'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
      ],
      'angles': [
          ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
          ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
          ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
      ]
  },
  'JUMP_SQUAT': {
      'keypoints': [
          'NOSE',                          # 0
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
          'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
      ],
      'angles': [
          ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
          ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')),
          ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
      ]
  },
  'JUMPING_JACK': {
      'keypoints': [
          'NOSE',                          # 0
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
          'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
          'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
          'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
      ],
      'angles': [
          ('shoulder_angle', ('LEFT_ELBOW', 'LEFT_SHOULDER', 'RIGHT_SHOULDER')),
          ('hip_spread', ('LEFT_KNEE', 'LEFT_HIP', 'RIGHT_HIP')),
          ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
      ]
  },
  'PUSH_UP': {
      'keypoints': [
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
          'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
          'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
          'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
      ],
      'angles': [
          ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
          ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
          ('shoulder_alignment', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP'))
      ]
  },
  'DEADLIFT': {
      'keypoints': [
          'NOSE',                          # 0
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
          'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
      ],
      'angles': [
          ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
          ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('back_angle', ('NOSE', 'LEFT_SHOULDER', 'LEFT_HIP'))
      ]
  },
  'KNEE_UP': {
      'keypoints': [
          'NOSE',                          # 0
          'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
          'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
      ],
      'angles': [
          ('hip_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('knee_height', ('NOSE', 'LEFT_HIP', 'LEFT_KNEE')),
          ('standing_leg_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE'))
      ]
  },
  'PLANK': {
      'keypoints': [
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
          'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
          'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
          'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
      ],
      'angles': [
          ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
          ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
          ('hip_alignment', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE'))
      ]
  },
  'SQUAT': {
      'keypoints': [
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
          'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
      ],
      'angles': [
          ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
          ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
      ]
  },
  'LUNGE': {
      'keypoints': [
          'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
          'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',  # 31, 32
          'LEFT_SHOULDER', 'RIGHT_SHOULDER' # 11, 12
      ],
      'angles': [
          ('front_knee_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE')),
          ('back_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('hip_angle', ('RIGHT_SHOULDER', 'RIGHT_HIP', 'RIGHT_KNEE')), 
          ('stance_width', ('LEFT_ANKLE', 'RIGHT_HIP', 'RIGHT_ANKLE')),
          ('torso_angle', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'RIGHT_HIP'))
      ]
  },
  'MOUNTAIN_CLIMBER': {
      'keypoints': [
          'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
          'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
          'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
          'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
          'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
          'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
      ],
      'angles': [
          ('plank_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
          ('knee_drive', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
          ('arm_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST'))
      ]
  }
}

# Mediapipe 키포인트 인덱스 매핑
KEYPOINT_DICT = {
  'NOSE': 0,
  'LEFT_SHOULDER': 11, 'RIGHT_SHOULDER': 12,
  'LEFT_ELBOW': 13, 'RIGHT_ELBOW': 14,
  'LEFT_WRIST': 15, 'RIGHT_WRIST': 16,
  'LEFT_HIP': 23, 'RIGHT_HIP': 24,
  'LEFT_KNEE': 25, 'RIGHT_KNEE': 26,
  'LEFT_ANKLE': 27, 'RIGHT_ANKLE': 28,
  'LEFT_FOOT_INDEX': 31, 'RIGHT_FOOT_INDEX': 32
}

def augment_sequence(sequence, noise_factor=0.05):
   noise = np.random.normal(0, noise_factor, sequence.shape)
   return sequence + noise

def process_gif_sequence(gif_path: str, exercise_name: str, target_frames: int = 30) -> np.ndarray:
  exercise_config = EXERCISE_KEYPOINTS[exercise_name]
  keypoint_names = exercise_config['keypoints']
  angle_configs = exercise_config['angles']
  
  mp_pose = mp.solutions.pose
  pose = mp_pose.Pose(static_image_mode=False, min_detection_confidence=0.5)
  
  frames_data = []
  gif = Image.open(gif_path)
  
  try:
      frame_count = 0
      while True:
          frame = Image.fromarray(np.array(gif))
          frame_array = cv2.cvtColor(np.array(frame), cv2.COLOR_RGB2BGR)
          results = pose.process(frame_array)
          
          if results.pose_landmarks:
              frame_keypoints = extract_keypoints_from_frame(
                  results.pose_landmarks.landmark,
                  keypoint_names
              )
              frame_angles = calculate_exercise_angles(
                  frame_keypoints,
                  angle_configs
              )
              angle_values = list(frame_angles.values())
              frames_data.append(angle_values)
          
          frame_count += 1
          gif.seek(frame_count)
  except EOFError:
      pass
  finally:
      gif.close()
  
  frames_data = np.array(frames_data)
  if len(frames_data) > 0:
      resampled_data = resample_sequence(frames_data, target_frames)
      return resampled_data
  return None

def create_exercise_template(exercise_gifs: dict, output_path: str):
  exercise_templates = {}
  
  for exercise_name, gif_paths in exercise_gifs.items():
      print(f"Processing {exercise_name}...")
      exercise_sequences = []
      
      for gif_path in gif_paths:
          sequence = process_gif_sequence(gif_path, exercise_name)
          if sequence is not None:
              exercise_sequences.append(sequence)

      # Find representative sequence from original sequences
      representative_sequence = find_representative_sequence(exercise_sequences)
      accuracy_stats = calculate_accuracy_statistics(representative_sequence, exercise_sequences)
      
      exercise_templates[exercise_name] = {
          'template': representative_sequence.tolist(),
          'accuracy_stats': accuracy_stats, 
          'keypoints': EXERCISE_KEYPOINTS[exercise_name]['keypoints'],
          'angles': EXERCISE_KEYPOINTS[exercise_name]['angles']
      }
  
  # Save templates
  with open(output_path, 'w') as f:
      json.dump(exercise_templates, f, indent=2)

def extract_keypoints_from_frame(landmarks, keypoint_names):
  keypoints = {}
  for name in keypoint_names:
      idx = KEYPOINT_DICT[name]
      landmark = landmarks[idx]
      keypoints[name] = (landmark.x, landmark.y, landmark.z)
  return keypoints

def calculate_exercise_angles(keypoints, angle_configs):
  angles = {}
  for angle_name, (p1_name, p2_name, p3_name) in angle_configs:
      p1 = np.array(keypoints[p1_name])
      p2 = np.array(keypoints[p2_name])
      p3 = np.array(keypoints[p3_name])
      angles[angle_name] = calculate_angle(p1, p2, p3)
  return angles

def calculate_angle(point1: np.ndarray, point2: np.ndarray, point3: np.ndarray) -> float:
  ba = point1 - point2
  bc = point3 - point2
  
  cosine_angle = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc))
  angle = np.arccos(cosine_angle)
  
  return np.degrees(angle)

def resample_sequence(sequence: np.ndarray, target_length: int) -> np.ndarray:
  current_length = len(sequence)
  indices = np.linspace(0, current_length-1, target_length)
  return np.array([sequence[int(round(idx))] for idx in indices])

def find_representative_sequence(sequences: List[np.ndarray]) -> np.ndarray:
  n_sequences = len(sequences)
  dtw_matrix = np.zeros((n_sequences, n_sequences))
  
  for i in range(n_sequences):
      for j in range(i+1, n_sequences):
          distance, _ = fastdtw(sequences[i], sequences[j], dist=euclidean)
          dtw_matrix[i,j] = dtw_matrix[j,i] = distance
  
  total_distances = dtw_matrix.sum(axis=0)
  representative_idx = np.argmin(total_distances)
  
  return sequences[representative_idx]

def calculate_accuracy_statistics(template: np.ndarray, sequences: List[np.ndarray]):
  distances = []
  for seq in sequences:
      distance, _ = fastdtw(template, seq, dist=euclidean)
      distances.append(distance)
  
  distances = np.array(distances)
  stats = {
      'mean_distance': float(np.mean(distances)),
      'std_distance': float(np.std(distances)),
      'max_allowed_distance': float(np.percentile(distances, 95))
  }
  
  return stats

if __name__ == "__main__":
  BASE_PATH = Path(__file__).parent.parent
  GIF_PATH = BASE_PATH / "data" / "gifs" / "refactored"
  TRUTH_VALUES_PATH = BASE_PATH / "ML" / "data" / "truth_values"

  exercise_gifs = {
      'BURPEE': [str(GIF_PATH / f"burpee_{i}.gif") for i in range(1, 11)],
      'DEADLIFT': [str(GIF_PATH / f"deadlift_{i}.gif") for i in range(1, 11)],
      'JUMP_SQUAT': [str(GIF_PATH / f"jump_squat_{i}.gif") for i in range(1, 11)],
      'JUMPING_JACK': [str(GIF_PATH / f"jumping_jack_{i}.gif") for i in range(1, 11)],
      'KNEE_UP': [str(GIF_PATH / f"knee_up_{i}.gif") for i in range(1, 11)],
      'LUNGE': [str(GIF_PATH / f"lunge_{i}.gif") for i in range(1, 11)],
      'MOUNTAIN_CLIMBER': [str(GIF_PATH / f"mountain_climber_{i}.gif") for i in range(1, 11)],
      'PLANK': [str(GIF_PATH / f"plank_{i}.gif") for i in range(1, 11)],
      'SQUAT': [str(GIF_PATH / f"squat_{i}.gif") for i in range(1, 11)]
  }

  output_path = BASE_PATH / "data" / "truth_values" / "exercise_templates.json"
  os.makedirs(os.path.dirname(output_path), exist_ok=True)
   
  create_exercise_template(exercise_gifs, str(output_path))