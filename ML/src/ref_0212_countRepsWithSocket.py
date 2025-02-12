# 파일명: ref_0212_countRepsWithSocket.py

import json
import logging
import asyncio
import os
from datetime import datetime
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image  # Pillow 라이브러리 (pip install pillow)

############################################################
# 로깅 설정
############################################################
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger("exercise-websocket")

############################################################
# (선택) MediaPipe Pose 키포인트 인덱스 매핑 예시
############################################################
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

############################################################
# 운동 분석 / 개수 카운팅 클래스
############################################################
class ExerciseAnalyzer:
    def __init__(self):
        # 정적/동적 운동 구분
        self.static_exercises = {'플랭크'}
        self.dynamic_exercises = {
            '버피', '점프 스쿼트', '점핑 잭', '팔굽혀펴기',
            '맨손 데드리프트', '런지', '스쿼트', '마운틴 클라이머', '니업'
        }

        # 운동 상태 저장 (스쿼트의 경우 추가 상태 변수 사용)
        self.exercise_states = {
            'current_exercise': None,
            'rep_count': 0,
            'accuracy_sum': 0.0,
            'accuracy_count': 0,
            'phase': 'ready',  # 다른 운동에 쓰일 수 있는 일반 phase
            'prev_angles': None,
            'start_time': None,
            'last_minute_reset': None,
            'current_minute_stats': {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            },
            'last_minute_result': None,
            'last_side': None
        }

        # 운동별 임계값 (예시)
        self.exercise_thresholds = {
            '스쿼트': {'knee_angle': 130},
            '런지': {'knee_angle': 120},
            '버피': {'hip_angle': 150},
            '점프 스쿼트': {'knee_angle': 140},
            '맨손 데드리프트': {'hip_angle': 160},
            '마운틴 클라이머': {'knee_angle': 90},
            '니업': {'knee_angle': 90},
            '점핑 잭': {'leg_spread_angle': 45},
            '팔굽혀펴기': {'elbow_angle': 90}
        }

        # 동적 운동 최소 정확도 기준
        self.min_accuracy = 10

        # Truth Value (기준 각도) JSON 로드용 설정
        self.truth_values_dir = r"C:\Users\gmltj\Desktop\S12P11E202\ML\data\truth_values"
        self.truth_filename = "exercise_templates_prev_one.json"
        self.loaded_truth = None

    ############################################################
    # Truth Value JSON 로드 (한번만)
    ############################################################
    def _load_truth_values_for_exercise(self, exercise_type):
        if self.loaded_truth is None:
            try:
                path = os.path.join(self.truth_values_dir, self.truth_filename)
                with open(path, "r") as f:
                    self.loaded_truth = json.load(f)
                logger.info(f"Loaded all truth values from {path}")
            except Exception as e:
                logger.error(f"Error loading truth values file: {e}")
                self.loaded_truth = {}
        return self.loaded_truth.get(exercise_type, None)

    ############################################################
    # Truth Value 대비 정확도 계산
    ############################################################
    def _compute_relative_accuracy(self, current_angles, accuracy, exercise_type):
        computed = accuracy if accuracy is not None else 0
        truth_data = self._load_truth_values_for_exercise(exercise_type)

        if exercise_type in self.exercise_thresholds:
            primary_angle = list(self.exercise_thresholds[exercise_type].keys())[0]
        else:
            primary_angle = None

        if truth_data and primary_angle:
            angle_index = None
            for idx, angle_def in enumerate(truth_data.get("angles", [])):
                if angle_def[0] == primary_angle:
                    angle_index = idx
                    break
            if angle_index is not None:
                template_list = truth_data.get("template", [])
                if len(template_list) > angle_index and template_list[angle_index]:
                    truth_array = template_list[angle_index]
                    frame_index = (self.exercise_states['accuracy_count'] - 1) % len(truth_array)
                    truth_angle = truth_array[frame_index]
                    if truth_angle != 0:
                        diff = abs(current_angles.get(primary_angle, 0) - truth_angle)
                        relative_error = diff / truth_angle * 100
                        computed = max(0, 100 - relative_error)
                    else:
                        computed = 100
        return computed

    ############################################################
    # 한국어 운동명 -> 영어 변환 (옵션)
    ############################################################
    def _convert_exercise_type(self, exercise_type):
        mapping = {
            "플랭크": "plank",
            "버피": "burpee",
            "점프 스쿼트": "jump squat",
            "점핑 잭": "jumping jack",
            "팔굽혀펴기": "pushup",
            "맨손 데드리프트": "deadlift",
            "런지": "lunge",
            "스쿼트": "squat",
            "마운틴 클라이머": "mountain climber",
            "니업": "knee up"
        }
        return mapping.get(exercise_type, exercise_type)

    ############################################################
    # 정적 운동 여부
    ############################################################
    def is_static_exercise(self, exercise_type):
        return exercise_type in self.static_exercises

    ############################################################
    # 1분 경과 체크 -> minute_result 생성
    ############################################################
    def _check_minute_completion(self):
        current_time = datetime.now()
        minute_completed = False

        if self.exercise_states['start_time'] is None:
            self.exercise_states['start_time'] = current_time
            self.exercise_states['last_minute_reset'] = current_time
            return minute_completed, None

        elapsed = (current_time - self.exercise_states['last_minute_reset']).total_seconds()
        if elapsed >= 60:
            minute_completed = True
            stats = self.exercise_states['current_minute_stats']
            avg_acc = 0
            if stats['accuracy_count'] > 0:
                avg_acc = stats['accuracy_sum'] / stats['accuracy_count']

            rep_for_minute = None
            if not self.is_static_exercise(self.exercise_states['current_exercise']):
                rep_for_minute = stats['rep_count']

            self.exercise_states['last_minute_result'] = {
                'minute_number': int((current_time - self.exercise_states['start_time']).total_seconds() // 60),
                'rep_count': rep_for_minute,
                'average_accuracy': round(avg_acc, 2)
            }
            self.exercise_states['current_minute_stats'] = {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            }
            self.exercise_states['last_minute_reset'] = current_time
            return minute_completed, self.exercise_states['last_minute_result']
        return minute_completed, None

    ############################################################
    # 운동 종류 변경 시 상태 초기화
    ############################################################
    def _reset_exercise_state(self, exercise_type):
        now = datetime.now()
        self.exercise_states = {
            'current_exercise': exercise_type,
            'rep_count': 0,
            'accuracy_sum': 0.0,
            'accuracy_count': 0,
            'phase': 'ready',
            'prev_angles': None,
            'start_time': now,
            'last_minute_reset': now,
            'current_minute_stats': {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            },
            'last_minute_result': None,
            'last_side': None
        }
        # 스쿼트의 경우, 전용 상태 변수(squat_phase와 last_rep_time)를 초기화
        if exercise_type == "스쿼트":
            self.exercise_states["squat_phase"] = "up"  # 초기 상태: 준비 자세(위쪽)
            self.exercise_states["last_rep_time"] = None
        logger.info(f"[Analyzer] Reset exercise to {exercise_type}")

    ############################################################
    # 운동 분석 (프레임 단위)
    ############################################################
    def analyze_exercise(self, exercise_type, current_angles, accuracy):
        if exercise_type != self.exercise_states['current_exercise']:
            self._reset_exercise_state(exercise_type)

        minute_completed, minute_result = self._check_minute_completion()

        if self.is_static_exercise(exercise_type):
            stats = self._analyze_static(accuracy)
        else:
            if exercise_type == "스쿼트":
                stats = self._analyze_squat(current_angles, accuracy)
            elif exercise_type == "버피":
                stats = self._analyze_burpee(current_angles, accuracy)
            elif exercise_type == "점프 스쿼트":
                stats = self._analyze_jump_squat(current_angles, accuracy)
            elif exercise_type == "맨손 데드리프트":
                stats = self._analyze_deadlift(current_angles, accuracy)
            elif exercise_type == "팔굽혀펴기":
                stats = self._analyze_pushup(current_angles, accuracy)
            elif exercise_type == "점핑 잭":
                stats = self._analyze_jumping_jack(current_angles, accuracy)
            elif exercise_type == "니업":
                stats = self._analyze_knee_up(current_angles, accuracy)
            elif exercise_type == "런지":
                stats = self._analyze_lunge(current_angles, accuracy)
            elif exercise_type == "마운틴 클라이머":
                stats = self._analyze_mountain_climber(current_angles, accuracy)
            else:
                stats = self._analyze_dynamic_exercise(current_angles, accuracy)

        return stats, minute_result

    ############################################################
    # 정적 운동 분석 (플랭크 등)
    ############################################################
    def _analyze_static(self, accuracy):
        if accuracy is not None:
            self.exercise_states['accuracy_sum'] += accuracy
            self.exercise_states['accuracy_count'] += 1
            self.exercise_states['current_minute_stats']['accuracy_sum'] += accuracy
            self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        return self._get_current_state()

    ############################################################
    # 기본 동적 운동 로직 (공통)
    ############################################################
    def _analyze_dynamic_exercise(self, current_angles, accuracy):
        ex_type = self.exercise_states['current_exercise']
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1

        if comp_acc >= self.min_accuracy:
            self.exercise_states['rep_count'] += 1
            self.exercise_states['current_minute_stats']['rep_count'] += 1

        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    ############################################################
    # 현재 상태 반환
    ############################################################
    def _get_current_state(self):
        if self.exercise_states['accuracy_count'] > 0:
            total_avg = self.exercise_states['accuracy_sum'] / self.exercise_states['accuracy_count']
        else:
            total_avg = 0
        return {
            'exercise_type': self.exercise_states['current_exercise'],
            'total_stats': {
                'rep_count': self.exercise_states['rep_count'],
                'average_accuracy': round(total_avg, 2)
            },
            'in_progress': {
                'rep_count': self.exercise_states['current_minute_stats']['rep_count'],
                'elapsed_time': (datetime.now() - (self.exercise_states['last_minute_reset'] or datetime.now())).total_seconds()
            }
        }

    ############################################################
    # 운동별 세부 분석 함수들
    ############################################################

    # ★ 수정된 스쿼트 분석 로직:
    # 스쿼트의 경우 전용 상태 변수("squat_phase")를 사용합니다.
    # - "up": 준비 자세 상태 (위쪽, 아직 내려가지 않음)
    # - "down": 내려간 상태(임계값 아래로 내려감)
    # rep는 "down" 상태에서 knee_angle가 up_threshold 이상으로 복귀하고,
    # 최소한의 시간(여기서는 0.5초)이 지난 경우에만 증가합니다.
    def _analyze_squat(self, current_angles, accuracy):
        ex_type = "스쿼트"
        down_threshold = self.exercise_thresholds[ex_type]["knee_angle"]  # 예: 130
        up_threshold = 140  # 시작 자세 임계값 (예: 140 이상)
        curr = current_angles.get("knee_angle", 0)
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)

        logger.debug(f"[Squat] Received current_angles: {current_angles}, accuracy: {accuracy}")
        logger.debug(f"[Squat] Current knee_angle: {curr}, Down threshold: {down_threshold}, Up threshold: {up_threshold}, Computed accuracy: {comp_acc}")

        squat_phase = self.exercise_states.get("squat_phase", "up")
        now = datetime.now()

        if squat_phase == "up":
            # 준비 상태에서 내려가기 시작하면 상태 전환
            if curr < down_threshold:
                self.exercise_states["squat_phase"] = "down"
                logger.debug("[Squat] Transitioned from 'up' to 'down'.")
        elif squat_phase == "down":
            # 내려간 상태에서 복귀하면 rep 증가 (단, 최소 시간 간격을 확인)
            if curr >= up_threshold and comp_acc >= self.min_accuracy:
                last_rep_time = self.exercise_states.get("last_rep_time")
                if last_rep_time is None or (now - last_rep_time).total_seconds() >= 0.5:
                    self.exercise_states["rep_count"] += 1
                    self.exercise_states["current_minute_stats"]["rep_count"] += 1
                    self.exercise_states["last_rep_time"] = now
                    self.exercise_states["squat_phase"] = "up"
                    logger.info(f"[Squat] Rep count incremented to {self.exercise_states['rep_count']}. Transitioned from 'down' to 'up'.")
        else:
            logger.debug(f"[Squat] Unhandled squat_phase: {squat_phase}")

        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_burpee(self, current_angles, accuracy):
        ex_type = "버피"
        threshold = self.exercise_thresholds[ex_type]["hip_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        curr = current_angles.get("hip_angle", 0)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'up'
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_jump_squat(self, current_angles, accuracy):
        ex_type = "점프 스쿼트"
        threshold = self.exercise_thresholds[ex_type]["knee_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        curr = current_angles.get("knee_angle", 0)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'up'
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_deadlift(self, current_angles, accuracy):
        ex_type = "맨손 데드리프트"
        threshold = self.exercise_thresholds[ex_type]["hip_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        curr = current_angles.get("hip_angle", 0)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'up'
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_pushup(self, current_angles, accuracy):
        ex_type = "팔굽혀펴기"
        threshold = self.exercise_thresholds[ex_type]["elbow_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        curr = current_angles.get("elbow_angle", 0)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'up'
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_jumping_jack(self, current_angles, accuracy):
        ex_type = "점핑 잭"
        threshold = self.exercise_thresholds[ex_type]["leg_spread_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        curr = current_angles.get("leg_spread_angle", 0)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'up'
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_knee_up(self, current_angles, accuracy):
        ex_type = "니업"
        threshold = self.exercise_thresholds[ex_type]["knee_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        curr = current_angles.get("knee_angle", 0)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'up'
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_lunge(self, current_angles, accuracy):
        ex_type = "런지"
        threshold = self.exercise_thresholds[ex_type]["knee_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, ex_type)
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        left = current_angles.get("LEFT_KNEE", 999)
        right = current_angles.get("RIGHT_KNEE", 999)
        if self.exercise_states["last_side"] is None:
            self.exercise_states["last_side"] = "LEFT" if left < right else "RIGHT"
        else:
            if self.exercise_states["last_side"] == "LEFT":
                if right < threshold and comp_acc >= self.min_accuracy:
                    self.exercise_states['rep_count'] += 1
                    self.exercise_states['current_minute_stats']['rep_count'] += 1
                    self.exercise_states["last_side"] = "RIGHT"
            else:
                if left < threshold and comp_acc >= self.min_accuracy:
                    self.exercise_states['rep_count'] += 1
                    self.exercise_states['current_minute_stats']['rep_count'] += 1
                    self.exercise_states["last_side"] = "LEFT"
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_mountain_climber(self, current_angles, accuracy):
        # 마운틴 클라이머는 런지와 동일 로직 사용
        return self._analyze_lunge(current_angles, accuracy)

############################################################
# 전역 Analyzer 인스턴스 생성
############################################################
analyzer = ExerciseAnalyzer()

############################################################
# FastAPI 앱 생성 + CORS 설정
############################################################
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # 프론트엔드 주소
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 정적 파일 마운트 (GIF 직접 보기용)
app.mount("/static", StaticFiles(directory=r"C:\Users\gmltj\Desktop\S12P11E202\ML\data\gifs\refactored"), name="static")

############################################################
# WebSocket 엔드포인트 (/ws)
############################################################
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    logger.info("WebSocket connected")
    periodic_task = asyncio.create_task(periodic_sender_ws(websocket, analyzer))
    try:
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)
            response = {}

            # 운동 종류 설정
            if "exercise_type" in msg:
                ex_type = msg["exercise_type"]
                analyzer._reset_exercise_state(ex_type)
                response["message"] = f"운동 종류가 {ex_type}로 업데이트됨"
                logger.info(f"Set exercise -> {ex_type}")

            # 파라미터 업데이트 (예: threshold, min_accuracy)
            if "update_param" in msg:
                params = msg["update_param"]
                curr_ex = analyzer.exercise_states['current_exercise']
                if curr_ex in analyzer.exercise_thresholds:
                    main_key = list(analyzer.exercise_thresholds[curr_ex].keys())[0]
                    new_thr = params.get("threshold", analyzer.exercise_thresholds[curr_ex][main_key])
                    analyzer.exercise_thresholds[curr_ex][main_key] = new_thr
                    response["message"] = f"{curr_ex} 임계값 {new_thr}으로 업데이트됨"
                    logger.info(f"Threshold updated -> {new_thr} for {curr_ex}")
                if "min_accuracy" in params:
                    analyzer.min_accuracy = params["min_accuracy"]
                    response["message"] = f"min_accuracy {params['min_accuracy']}으로 업데이트됨"
                    logger.info(f"min_accuracy updated -> {analyzer.min_accuracy}")

            # 프레임 데이터 처리
            if "frame_accuracy" in msg:
                frame_acc = float(msg["frame_accuracy"])
                curr_angles = msg.get("current_angles", {})
                old_rep = analyzer.exercise_states['rep_count']
                stats, minute_res = analyzer.analyze_exercise(
                    analyzer.exercise_states['current_exercise'] or "스쿼트",
                    curr_angles,
                    frame_acc
                )
                response.update(stats)
                new_rep = analyzer.exercise_states['rep_count']
                if new_rep > old_rep:
                    avg_acc = 0
                    if analyzer.exercise_states['accuracy_count'] > 0:
                        avg_acc = analyzer.exercise_states['accuracy_sum'] / analyzer.exercise_states['accuracy_count']
                    response["rep_increment"] = {"rep_count": new_rep, "average_accuracy": round(avg_acc, 2)}
                    logger.info(f"rep_increment -> {response['rep_increment']}")
                if minute_res:
                    response["minute_result"] = minute_res
            if response:
                await websocket.send_text(json.dumps(response))
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        periodic_task.cancel()
        logger.info("WebSocket disconnected")

############################################################
# 2초 주기 업데이트 (WebSocket 전용)
############################################################
async def periodic_sender_ws(websocket: WebSocket, analyzer: ExerciseAnalyzer):
    try:
        while True:
            await asyncio.sleep(2)
            update = {"type": "periodic_update"}
            curr_state = analyzer._get_current_state()
            update.update(curr_state)
            await websocket.send_text(json.dumps(update))
    except asyncio.CancelledError:
        pass
    except Exception as e:
        logger.error(f"Error in periodic_sender_ws: {e}")

############################################################
# /test_gif_continuous 엔드포인트
############################################################
@app.get("/test_gif_continuous")
async def test_gif_continuous():
    """
    지정된 GIF 파일(예: squat_10.gif)을 무한 반복하면서,
    현재 운동(예: 스쿼트)에 따라 인위적으로 관절 각도를 설정하여
    운동 동작을 시뮬레이션하고, 각 프레임마다 rep_count 등의 정보를 스트리밍으로 반환합니다.
    """
    gif_path = r"C:\Users\gmltj\Desktop\S12P11E202\ML\data\gifs\refactored\squat_10.gif"
    if not os.path.exists(gif_path):
        return {"error": f"GIF 파일을 찾을 수 없음: {gif_path}"}

    try:
        img = Image.open(gif_path)
        n_frames = getattr(img, "n_frames", 1)
        logger.info(f"Loaded GIF with {n_frames} frames: {gif_path}")
    except Exception as e:
        return {"error": f"GIF 파일 열기 오류: {str(e)}"}

    # 현재 운동 (없으면 디폴트 스쿼트)
    curr_ex = analyzer.exercise_states['current_exercise'] or "스쿼트"
    logger.info(f"[test_gif_continuous] current_exercise={curr_ex}")

    # 운동별 관절 각도 키 및 시뮬레이션 값
    if curr_ex == "스쿼트":
        angle_key = "knee_angle"
        angle_vals = (100, 140)  # 짝수 프레임: 내려간 각도, 홀수 프레임: 시작 각도
    elif curr_ex == "버피":
        angle_key = "hip_angle"
        angle_vals = (90, 160)
    elif curr_ex == "팔굽혀펴기":
        angle_key = "elbow_angle"
        angle_vals = (70, 150)
    else:
        angle_key = "knee_angle"
        angle_vals = (100, 140)

    async def gif_generator():
        while True:
            for i in range(n_frames):
                angle = angle_vals[0] if (i % 2 == 0) else angle_vals[1]
                old_rep = analyzer.exercise_states['rep_count']
                stats, _ = analyzer.analyze_exercise(
                    curr_ex,
                    current_angles={angle_key: angle},
                    accuracy=100
                )
                new_rep = analyzer.exercise_states['rep_count']
                frame_data = {
                    "frame_index": i,
                    "exercise_type": curr_ex,
                    "angle_key": angle_key,
                    "angle_value": angle,
                    "rep_count": new_rep,
                    "timestamp": datetime.now().isoformat()
                }
                if new_rep > old_rep:
                    frame_data["rep_increment"] = True
                yield json.dumps(frame_data) + "\n"
                await asyncio.sleep(0.15)
    return StreamingResponse(gif_generator(), media_type="text/event-stream")
