import os
from pathlib import Path
import numpy as np
import json
import mediapipe as mp
from PIL import Image
import cv2
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Conv1D, MaxPooling1D, Dense, Flatten, Dropout
from fastdtw import fastdtw
from scipy.spatial.distance import euclidean
from enum import Enum
from typing import List, Dict, Tuple
class ExercisePhase(Enum):
    START = "start"
    DESCENT_1 = "descent_1"
    DESCENT_2 = "descent_2"
    MAX_CONTRACTION = "max_contraction"
    ASCENT_1 = "ascent_1"
    ASCENT_2 = "ascent_2"
    FINISH = "finish"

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

def process_gif_sequence(gif_path: str, exercise_name: str, target_frames: int = 30) -> np.ndarray:
    """GIF에서 키포인트 시퀀스 추출 및 정규화"""
    exercise_config = EXERCISE_KEYPOINTS[exercise_name]
    keypoint_names = exercise_config['keypoints']
    angle_configs = exercise_config['angles']
    
    mp_pose = mp.solutions.pose
    pose = mp_pose.Pose(static_image_mode=False, min_detection_confidence=0.5)
    
    frames_data = []
    gif = Image.open(gif_path)
    
    try:
        while True:
            frame_array = cv2.cvtColor(np.array(gif), cv2.COLOR_RGB2BGR)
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
            
            gif.seek(gif.tell() + 1)
    except EOFError:
        pass
    
    frames_data = np.array(frames_data)
    resampled_data = resample_sequence(frames_data, target_frames)
    
    return resampled_data

def extract_keypoints_from_frame(landmarks, keypoint_names):
    """프레임에서 필요한 키포인트 추출"""
    keypoints = {}
    for name in keypoint_names:
        idx = KEYPOINT_DICT[name]
        landmark = landmarks[idx]
        keypoints[name] = (landmark.x, landmark.y, landmark.z)
    return keypoints

def calculate_exercise_angles(keypoints, angle_configs):
    """운동별 정의된 각도 계산"""
    angles = {}
    for angle_name, (p1_name, p2_name, p3_name) in angle_configs:
        p1 = np.array(keypoints[p1_name])
        p2 = np.array(keypoints[p2_name])
        p3 = np.array(keypoints[p3_name])
        angles[angle_name] = calculate_angle(p1, p2, p3)
    return angles

def calculate_angle(point1: np.ndarray, point2: np.ndarray, point3: np.ndarray) -> float:
    """세 점 사이의 각도 계산"""
    ba = point1 - point2
    bc = point3 - point2
    
    cosine_angle = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc))
    angle = np.arccos(cosine_angle)
    
    return np.degrees(angle)

def resample_sequence(sequence: np.ndarray, target_length: int) -> np.ndarray:
    """시퀀스 길이 표준화"""
    current_length = len(sequence)
    indices = np.linspace(0, current_length-1, target_length)
    return np.array([sequence[int(round(idx))] for idx in indices])

def create_exercise_template(exercise_gifs: dict, output_path: str):
    """운동 템플릿 생성 및 저장"""
    exercise_templates = {}
    
    for exercise_name, gif_paths in exercise_gifs.items():
        print(f"Processing {exercise_name}...")
        exercise_sequences = []
        
        for gif_path in gif_paths:
            sequence = process_gif_sequence(gif_path, exercise_name)
            exercise_sequences.append(sequence)
        
        representative_sequence = find_representative_sequence(exercise_sequences)
        phase_templates = segment_into_phases(representative_sequence)
        
        # phase_templates가 이미 list인 경우 tolist() 호출 제거
        phase_templates_json = phase_templates  # 직접 할당
        
        phase_stats = calculate_phase_statistics(phase_templates, exercise_sequences)
        
        exercise_templates[exercise_name] = {
            'phase_templates': phase_templates_json,
            'phase_stats': phase_stats,
            'keypoints': EXERCISE_KEYPOINTS[exercise_name]['keypoints'],
            'angles': EXERCISE_KEYPOINTS[exercise_name]['angles']
        }
    
    # JSON 저장
    with open(output_path, 'w') as f:
        json.dump(exercise_templates, f, indent=2)

def find_representative_sequence(sequences: List[np.ndarray]) -> np.ndarray:
    """DTW를 사용하여 대표 시퀀스 찾기"""
    n_sequences = len(sequences)
    dtw_matrix = np.zeros((n_sequences, n_sequences))
    
    # 모든 시퀀스 쌍 간의 DTW 거리 계산
    for i in range(n_sequences):
        for j in range(i+1, n_sequences):
            distance, _ = fastdtw(sequences[i], sequences[j], dist=euclidean)
            dtw_matrix[i,j] = dtw_matrix[j,i] = distance
    
    # 총 거리가 가장 작은 시퀀스 선택
    total_distances = dtw_matrix.sum(axis=0)
    representative_idx = np.argmin(total_distances)
    
    return sequences[representative_idx]

def segment_into_phases(sequence: np.ndarray) -> Dict[str, np.ndarray]:
    """시퀀스를 7단계로 분할"""
    n_frames = len(sequence)
    phase_lengths = [
        int(n_frames * ratio) for ratio in [0.1, 0.15, 0.15, 0.2, 0.15, 0.15, 0.1]
    ]
    
    # 마지막 프레임까지 모두 포함되도록 조정
    phase_lengths[-1] += n_frames - sum(phase_lengths)
    
    phases = {}
    start_idx = 0
    
    for phase_name, length in zip(ExercisePhase, phase_lengths):
        end_idx = start_idx + length
        # numpy array를 list로 변환하여 저장
        phases[phase_name.value] = sequence[start_idx:end_idx].tolist()
        start_idx = end_idx
    
    return phases

def calculate_phase_statistics(phase_templates: Dict[str, np.ndarray],
                             reference_sequences: List[np.ndarray]) -> Dict[str, Dict[str, float]]:
    """각 단계별 통계 계산"""
    phase_stats = {}
    
    for phase_name, template in phase_templates.items():
        # 각 참조 시퀀스에서 해당 단계와 가장 유사한 부분 찾기
        alignments = []
        for ref_seq in reference_sequences:
            alignment = find_best_alignment(template, ref_seq)
            alignments.append(alignment)
        
        # numpy array를 list로 변환하여 저장
        alignments_array = np.array(alignments)
        stats = {
            'mean': np.mean(alignments_array, axis=0).tolist(),
            'std': np.std(alignments_array, axis=0).tolist(),
            'variance_threshold': np.percentile(alignments_array, 95, axis=0).tolist()
        }
        
        phase_stats[phase_name] = stats
    
    return phase_stats

def find_best_alignment(template: np.ndarray, sequence: np.ndarray) -> np.ndarray:
    """시퀀스에서 템플릿과 가장 잘 매칭되는 부분 찾기"""
    min_distance = float('inf')
    best_alignment = None
    
    for i in range(len(sequence) - len(template) + 1):
        window = sequence[i:i+len(template)]
        distance, _ = fastdtw(template, window, dist=euclidean)
        
        if distance < min_distance:
            min_distance = distance
            best_alignment = window
    
    return best_alignment

# 실행 코드
if __name__ == "__main__":
    # 기본 경로 설정
    BASE_PATH = Path(__file__).parent.parent  # src의 부모 디렉토리로 이동
    GIF_PATH = BASE_PATH / "data" / "gifs" / "refactored"
    TRUTH_VALUES_PATH = BASE_PATH / "ML" / "data" / "truth_values"

    # 운동별 GIF 파일 경로 설정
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

    # 저장 경로 설정 및 디렉토리 생성
    output_path = TRUTH_VALUES_PATH / "exercise_templates.json"
    os.makedirs(TRUTH_VALUES_PATH, exist_ok=True)

    # 템플릿 생성
    create_exercise_template(exercise_gifs, str(output_path))