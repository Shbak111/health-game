import asyncio
import os
import base64
from aiohttp import web
import socketio
import cv2
import mediapipe as mp
import numpy as np
import json
from datetime import datetime
import tensorflow as tf
from tensorflow.keras.models import load_model
from pathlib import Path

#웹캠 대신 이미지를 로드할 때 쓸 PIL
from PIL import Image

# Socket.IO 서버 생성
sio = socketio.AsyncServer(cors_allowed_origins='*', async_mode='aiohttp')
app = web.Application()
sio.attach(app)

class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type=None):
        self.debug_mode = False
        self.record_transitions = False
        self.exercise_type = exercise_type if exercise_type else "SQUAT"
        # Mediapipe 설정
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        
        # 현재 파일의 경로를 기준으로 상대 경로 설정
        current_dir = os.path.dirname(os.path.abspath(__file__))
        parent_dir = os.path.dirname(current_dir)
        
        # 모델과 템플릿 파일 경로
        model_path = os.path.join(parent_dir, 'data', 'truth_values', 'exercise_phase_classifier.h5')
        template_path = os.path.join(parent_dir, 'data', 'truth_values', 'exercise_templates.json')
        
        print(f"Loading model from: {model_path}")
        print(f"Loading templates from: {template_path}")
        
        # 모델과 템플릿 로드
        self.model = load_model(model_path)
        with open(template_path, 'r', encoding='utf-8') as f:
            self.templates = json.load(f)
        
        # 시퀀스 및 위상 관련 변수
        self.sequence_buffer = []
        self.max_seq_length = 6
        self.feature_dim = 5
        self.phase_history = []
        self.phase_buffer = []
        self.buffer_size = 15  # 버퍼 크기 조정
        
        # 위상 전환 관련 변수
        self.last_phase = None
        self.phase_confidence = 0
        self.min_confidence_threshold = 0.35
        self.last_transition_time = datetime.now()
        self.min_phase_duration = 0.2  # 최소 위상 지속 시간 (초)
        
        # 각도 스무딩을 위한 버퍼
        self.angle_buffers = {
            'hip_angle': [],
            'knee_angle': [],
            'ankle_angle': []
        }
        self.angle_buffer_size = 7

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        """세 점 사이의 각도 계산"""
        p1_idx = KEYPOINT_DICT[p1_name]
        p2_idx = KEYPOINT_DICT[p2_name]
        p3_idx = KEYPOINT_DICT[p3_name]
        
        p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
        p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
        p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])
        
        # 벡터 계산
        v1 = p1 - p2
        v2 = p3 - p2
        
        # 각도 계산
        cosine_angle = np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2))
        angle = np.arccos(np.clip(cosine_angle, -1.0, 1.0))
        
        # 라디안을 각도로 변환
        angle = np.degrees(angle)
        return angle
    
    def smooth_angle(self, angle_name, new_angle):
        """각도값 스무딩"""
        buffer = self.angle_buffers[angle_name]
        buffer.append(new_angle)
        if len(buffer) > self.angle_buffer_size:
            buffer.pop(0)

        # 가중치 적용 (최근 값에 더 높은 가중치)
        weights = np.exp(np.linspace(0, 1, len(buffer)))
        weighted_mean = np.average(buffer, weights=weights)
        return weighted_mean

    def is_valid_angle_change(self, prev_angles, curr_angles):
        """각도 변화가 물리적으로 가능한지 검증"""
        max_angle_change = 40  # 한 프레임당 최대 각도 변화
        
        for angle_name in prev_angles:
            if abs(curr_angles[angle_name] - prev_angles[angle_name]) > max_angle_change:
                return False
        return True

    def calculate_phase_confidence(self, probabilities):
        """위상 예측 신뢰도 계산"""
        sorted_probs = sorted(probabilities, reverse=True)
        confidence = sorted_probs[0] - sorted_probs[1]  # 1위와 2위의 차이
        return confidence

    def preprocess_landmarks(self, landmarks):
        """랜드마크를 모델 입력용 특성 벡터로 변환"""
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
        
        # 상대적 높이 계산
        # hip_y = landmarks[KEYPOINT_DICT['LEFT_HIP']].y
        # knee_y = landmarks[KEYPOINT_DICT['LEFT_KNEE']].y
        # ankle_y = landmarks[KEYPOINT_DICT['LEFT_ANKLE']].y
        
        features = np.array([
        hip_angle / 180.0,
        knee_angle / 180.0,
        ankle_angle / 180.0
    ])
        
        return features, {'hip_angle': hip_angle, 'knee_angle': knee_angle, 'ankle_angle': ankle_angle}
    
    def check_phase_transition_conditions(self, angles, current_phase, exercise_type):
        """templates와 각도 변화를 기반으로 한 phase 전환 검증"""
        if current_phase is None:
            return "1"

        # templates에서 phase_templates 데이터 가져오기
        try:
            templates = self.templates[exercise_type]["phase_templates"]
        except KeyError:
            print(f"Warning: No templates found for exercise type {exercise_type}")
            return current_phase

        # 현재 각도 리스트 생성
        current_angles_list = [
            angles.get('hip_angle', 0),
            angles.get('knee_angle', 0),
            angles.get('ankle_angle', 0)
        ]

        # Phase 번호 처리
        try:
            current_phase_num = int(current_phase)
            next_phase = str(current_phase_num % 7 + 1)
        except ValueError:
            # phase가 문자열인 경우 ('start', 'descent_1' 등)
            phase_sequence = ['start', 'descent_1', 'descent_2', 'max_contraction', 
                            'ascent_1', 'ascent_2', 'finish']
            try:
                current_idx = phase_sequence.index(current_phase)
                next_phase = phase_sequence[(current_idx + 1) % len(phase_sequence)]
            except ValueError:
                print(f"Warning: Unknown phase {current_phase}")
                return current_phase

        # 현재 phase와 가장 유사한 템플릿 찾기
        min_diff = float('inf')
        best_match_phase = current_phase
        
        for phase_name, phase_templates in templates.items():
            for template in phase_templates:
                # 템플릿 길이 확인
                if len(template) >= len(current_angles_list):
                    # 현재 각도와 템플릿의 차이 계산
                    template_angles = template[:len(current_angles_list)]  # 필요한 각도만 사용
                    diff = sum(abs(c - t) for c, t in zip(current_angles_list, template_angles))
                    
                    if diff < min_diff:
                        min_diff = diff
                        best_match_phase = phase_name

        # 디버깅 정보 출력
        if self.debug_mode:
            print(f"Current angles: {current_angles_list}")
            print(f"Best match phase: {best_match_phase}")
            print(f"Minimum difference: {min_diff}")

        # Phase 전환 임계값 설정
        transition_threshold = 30  # 각도 차이 임계값
        
        # 만약 더 잘 맞는 phase가 있고, 차이가 임계값보다 작다면 전환
        if best_match_phase != current_phase and min_diff < transition_threshold:
            if self.debug_mode:
                print(f"Phase transition suggested: {current_phase} -> {best_match_phase}")
                print(f"Difference: {min_diff}")
            return best_match_phase

        return current_phase

    def validate_phase_transition(self, current_phase, predicted_phase, confidence, angles):
        """개선된 phase 전환 검증"""
        # 초기화 단계
        if current_phase is None:
            self.last_phase = "1"
            return True
            
        # 최소 시간 체크 - 너무 짧은 간격으로 체크하지 않도록
        time_since_last_transition = (datetime.now() - self.last_transition_time).total_seconds()
        if time_since_last_transition < 0.15:  # 시간을 좀 더 짧게 조정
            return False

        # 이전 각도 기록 초기화 (필요한 경우)
        if not hasattr(self, 'prev_angles'):
            self.prev_angles = angles
            return False

        # 각도 변화량 계산
        angle_changes = {
            name: angles[name] - self.prev_angles.get(name, angles[name])
            for name in angles
        }

        # 각도 변화 방향성 확인
        major_angles = ['hip_angle', 'knee_angle']
        angle_trends = [
            angle_changes[angle] for angle in major_angles
            if angle in angle_changes
        ]

        # 현재 phase 번호를 정수로 변환 (문자열인 경우 대비)
        try:
            current_phase_num = int(current_phase)
        except ValueError:
            # phase가 문자열 형태일 경우 ('start', 'descent_1' 등)
            phase_mapping = {
                'start': 1,
                'descent_1': 2,
                'descent_2': 3,
                'max_contraction': 4,
                'ascent_1': 5,
                'ascent_2': 6,
                'finish': 7
            }
            current_phase_num = phase_mapping.get(current_phase, 1)

        # Phase 전환 로직 추가
        if len(angle_trends) >= 2:
            all_decreasing = all(change < -2 for change in angle_trends)
            all_increasing = all(change > 2 for change in angle_trends)
            
            if all_decreasing and current_phase_num < 4:
                # 하강 중이고 아직 최저점 전이면 phase 진행
                if self.debug_mode:
                    print("Descending motion detected")
                return True
                    
            elif all_increasing and current_phase_num >= 4:
                # 상승 중이고 최저점 이후면 phase 진행
                if self.debug_mode:
                    print("Ascending motion detected")
                return True

        # templates 기반 검증
        suggested_phase = self.check_phase_transition_conditions(angles, current_phase, self.exercise_type)
        if suggested_phase != current_phase:
            if self.debug_mode:
                print(f"Phase transition validated by templates: {current_phase} -> {suggested_phase}")
            return True

        # 현재 각도 저장
        self.prev_angles = angles.copy()
        
        return False

    def get_phase_progress(self, angles, current_phase, exercise_type):
        """현재 phase 내에서의 진행도 계산"""
        if current_phase is None:
            return 0

        templates = self.templates[exercise_type]["phase_templates"]
        
        # 현재 phase의 템플릿들
        current_templates = templates.get(current_phase, [])
        if not current_templates:
            return 0
            
        # 다음 phase 결정
        phases = list(templates.keys())
        current_idx = phases.index(current_phase)
        next_idx = (current_idx + 1) % len(phases)
        next_phase = phases[next_idx]
        next_templates = templates[next_phase]
        
        # 현재 각도 리스트
        current_angles_list = [
            angles.get('hip_angle', 0),
            angles.get('knee_angle', 0),
            angles.get('ankle_angle', 0),
            angles.get('shoulder_angle', 0)
        ]
        
        # 현재 phase와 다음 phase의 대표 템플릿 선택
        current_template = current_templates[0]  # 첫 번째 템플릿 사용
        next_template = next_templates[0]
        
        # 진행도 계산
        total_diff = sum(abs(next_t - curr_t) for curr_t, next_t in zip(current_template, next_template))
        if total_diff == 0:
            return 0
            
        current_diff = sum(abs(curr_a - curr_t) for curr_a, curr_t in zip(current_angles_list, current_template))
        progress = (current_diff / total_diff) * 100
        
        return min(max(progress, 0), 100)  # 0-100 사이로 제한

    def analyze_frame(self, frame, exercise_type):
        """프레임 분석 및 단계 예측"""
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        
        if not results.pose_landmarks:
            return None

        # 특성 추출 및 각도 계산
        features, current_angles = self.preprocess_landmarks(results.pose_landmarks.landmark)
        
        # 각도 스무딩
        smoothed_angles = {}
        for angle_name, angle_value in current_angles.items():
            smoothed_angles[angle_name] = self.smooth_angle(angle_name, angle_value)
        
        # 이전 각도가 있다면 변화량 검증
        if hasattr(self, 'prev_angles'):
            if not self.is_valid_angle_change(self.prev_angles, smoothed_angles):
                return None
        self.prev_angles = smoothed_angles
        
        # 시퀀스 버퍼 업데이트
        self.sequence_buffer.append(features)
        if len(self.sequence_buffer) > self.max_seq_length:
            self.sequence_buffer.pop(0)
        
        if len(self.sequence_buffer) < self.max_seq_length:
            print(f"Buffer not full: {len(self.sequence_buffer)}/{self.max_seq_length}")
            return None
            
        # 모델 예측
        sequence = np.array(self.sequence_buffer)
        padded_sequence = np.zeros((self.max_seq_length, self.feature_dim))
        padded_sequence[:sequence.shape[0], :sequence.shape[1]] = sequence
        
        model_input = np.expand_dims(padded_sequence, axis=0)

        # 디버깅을 위한 로그 추가
        print("\n=== Model Prediction Debug ===")
        print("Sequence buffer size:", len(self.sequence_buffer))
        print("Model input shape:", model_input.shape)
        print("Feature dimension:", self.feature_dim)

        phase_probabilities = self.model.predict(model_input, verbose=0)[0]

        # phase 매핑 추가
        phase_mapping = {
            0: "start",
            1: "descent_1",
            2: "descent_2",
            3: "max_contraction",
            4: "ascent_1",
            5: "ascent_2",
            6: "finish"
        }

        # 신뢰도 계산
        confidence = self.calculate_phase_confidence(phase_probabilities)
        phase_mapping = {
            0: "start",
            1: "descent_1",
            2: "descent_2",
            3: "max_contraction",
            4: "ascent_1",
            5: "ascent_2",
            6: "finish"
        }
        predicted_phase = phase_mapping[np.argmax(phase_probabilities)]
        
        # 위상 전환 검증
        if self.validate_phase_transition(self.last_phase, predicted_phase, confidence, smoothed_angles):
            suggested_phase = self.check_phase_transition_conditions(smoothed_angles, self.last_phase, exercise_type)
            if suggested_phase is not None:
                self.last_phase = suggested_phase
                self.last_transition_time = datetime.now()
                print(f"\nPhase transition: {self.last_phase} -> {suggested_phase}")
                print(f"Hip angle: {smoothed_angles['hip_angle']:.2f}, Knee angle: {smoothed_angles['knee_angle']:.2f}")
        elif self.last_phase is not None:
            predicted_phase = self.last_phase
            
        # 포즈 시각화
        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            results.pose_landmarks,
            self.mp_pose.POSE_CONNECTIONS
        )
        
        return {
            "timestamp": datetime.now().isoformat(),
            "exercise_type": exercise_type,
            "predicted_phase": predicted_phase,
            "phase_probabilities": {
                f"phase_{i+1}": float(prob) * 100 
                for i, prob in enumerate(phase_probabilities)
            },
            "current_angles": smoothed_angles,
            "confidence": confidence * 100,
            "annotated_frame": base64.b64encode(cv2.imencode('.jpg', annotated_frame)[1]).decode()
        }

    # KEYPOINT_DICT는 기존 코드에서 그대로 사용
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

@sio.event
async def connect(sid, environ):
    print(f'Client connected: {sid}')

@sio.event
async def disconnect(sid):
    print(f'Client disconnected: {sid}')

#웹캠대신 gif를 사용할 때 사용할 메서드
def get_gif_frames(gif_path):
    """GIF 파일에서 프레임 추출"""
    frames = []
    try:
        gif = Image.open(gif_path)
        for frame_idx in range(gif.n_frames):
            gif.seek(frame_idx)
            # RGBA를 RGB로 변환
            rgb_frame = Image.new("RGB", gif.size, (255, 255, 255))
            rgb_frame.paste(gif, mask=gif.convert('RGBA').split()[3])
            
            # PIL Image를 OpenCV 형식으로 변환
            opencv_frame = cv2.cvtColor(np.array(rgb_frame), cv2.COLOR_RGB2BGR)
            frames.append(opencv_frame)
            
        return frames
    except Exception as e:
        print(f"Error loading GIF: {str(e)}")
        return None
    
async def analyze_and_emit():
    analyzer = ExercisePhaseAnalyzer()
    exercise_type = "BURPEE"  # 수정된 부분
    #웹캠 화소 이슈로 인한 GIF 로드

    current_dir = os.path.dirname(os.path.abspath(__file__))
    parent_dir = os.path.dirname(current_dir)
    file_path = os.path.join(parent_dir, 'data', 'gifs', 'refactored', 'squat_1.gif')  # 수정된 부분
    print(f"Loading file from: {file_path}")

    print("\nStarting phase analysis... Press 'q' to quit")
    # 파일 확장자 확인
    _, ext = os.path.splitext(file_path)
    
    if ext.lower() == '.gif':
        # GIF 파일 처리
        frames = get_gif_frames(file_path)
        if frames is None:
            print("Error: Could not load GIF file")
            return
            
        print(f"Loaded GIF with {len(frames)} frames")
        video_frames = frames
        use_cap = False
    else:
        # 일반 비디오 파일 처리
        cap = cv2.VideoCapture(file_path)
        if not cap.isOpened():
            print(f"Error: Could not open video file: {file_path}")
            return
        use_cap = True

    print("\nStarting phase analysis... Press 'q' to quit")
    
    frame_count = 0
    try:
        while True:
            if use_cap:
                ret, frame = cap.read()
                if not ret:
                    print("End of video file")
                    break
            else:
                if frame_count >= len(video_frames):
                    print("End of GIF file")
                    # GIF 반복을 위해 프레임 카운트 리셋
                    frame_count = 0
                frame = video_frames[frame_count]

            frame_count += 1
            try:
                # 프레임 분석
                result = analyzer.analyze_frame(frame, exercise_type)
                if result is not None:
                    # 결과 출력
                    print("\n" + "="*50)
                    print(f"Frame: {frame_count}")
                    print(f"Predicted Phase: {result['predicted_phase']}")
                    print(f"Confidence: {result['confidence']:.2f}%")
                    print("\nPhase Probabilities:")
                    for phase, prob in result['phase_probabilities'].items():
                        print(f"  {phase}: {prob:.2f}%")
                    print("\nCurrent Angles:")
                    for angle_name, angle_value in result['current_angles'].items():
                        print(f"  {angle_name}: {angle_value:.2f}°")
                    print("="*50)
                    
                    # 웹소켓으로 결과 전송
                    await sio.emit('analysis_result', result)
                
                # 프레임 표시
                cv2.imshow('Phase Analysis', frame)
                key = cv2.waitKey(30) & 0xFF  # 30ms 대기
                if key == ord('q'):
                    break
                elif key == ord('p'):  # 일시정지
                    cv2.waitKey(0)
                elif key == ord('s'):  # 프레임별 분석
                    cv2.waitKey(0)
                    
            except Exception as e:
                print(f"Error processing frame {frame_count}: {str(e)}")
                continue
            
            await asyncio.sleep(0.03)

    except Exception as e:
        print(f"Error in analyze_and_emit: {str(e)}")
    finally:
        if use_cap:
            cap.release()
        cv2.destroyAllWindows()
        print("\nAnalysis stopped.")

async def cleanup(app):
    print("Cleaning up resources...")
    cv2.destroyAllWindows()

async def start_server():
    app.on_cleanup.append(cleanup)
    
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, 'localhost', 8000)
    await site.start()
    
    print("Server started at http://localhost:8000")
    
    try:
        analyze_task = asyncio.create_task(analyze_and_emit())
        await asyncio.gather(
            analyze_task,
            asyncio.Future()  # 서버를 계속 실행 상태로 유지
        )
    except asyncio.CancelledError:
        print("Server shutting down...")
    finally:
        await runner.cleanup()

if __name__ == '__main__':
    try:
        asyncio.run(start_server())
    except KeyboardInterrupt:
        print("\nServer stopped by user")