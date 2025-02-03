from enum import Enum
import numpy as np
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Conv1D, MaxPooling1D, Dense, Flatten, Dropout, BatchNormalization
from tensorflow.keras.utils import to_categorical
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau
from tensorflow.keras.optimizers import Adam
import json
from pathlib import Path
from sklearn.model_selection import train_test_split

class ExercisePhase(Enum):
    START = "start"
    DESCENT_1 = "descent_1"
    DESCENT_2 = "descent_2"
    MAX_CONTRACTION = "max_contraction"
    ASCENT_1 = "ascent_1"
    ASCENT_2 = "ascent_2"
    FINISH = "finish"

def create_1d_cnn_model(input_shape, num_phases):
    """1D CNN 모델 생성 - 정확도 개선을 위한 균형잡힌 버전"""
    model = Sequential([
        # 첫 번째 Conv1D 블록
        Conv1D(64, kernel_size=2, activation='relu', input_shape=input_shape, padding='same'),
        BatchNormalization(),
        Conv1D(64, kernel_size=2, activation='relu', padding='same'),
        BatchNormalization(),
        MaxPooling1D(pool_size=2),
        Dropout(0.3),
        
        # 두 번째 Conv1D 블록
        Conv1D(128, kernel_size=2, activation='relu', padding='same'),
        BatchNormalization(),
        Conv1D(128, kernel_size=2, activation='relu', padding='same'),
        BatchNormalization(),
        MaxPooling1D(pool_size=2),
        Dropout(0.4),
        
        Flatten(),
        Dense(128, activation='relu', kernel_regularizer='l2'),
        BatchNormalization(),
        Dropout(0.4),
        Dense(64, activation='relu', kernel_regularizer='l2'),
        BatchNormalization(),
        Dropout(0.4),
        Dense(num_phases, activation='softmax')
    ])
    
    optimizer = Adam(learning_rate=0.001)  # Learning rate 증가
    model.compile(optimizer=optimizer,
                 loss='categorical_crossentropy',
                 metrics=['accuracy'])
    
    return model

def augment_sequence(sequence):
    """개선된 시계열 데이터 증강 함수"""
    augmented_sequences = []
    seq_length = sequence.shape[0]
    
    # 1. Gaussian noise 추가 (여러 강도로)
    for noise_factor in [0.01, 0.03, 0.05]:
        noise = np.random.normal(0, noise_factor, sequence.shape)
        augmented_sequences.append(sequence + noise)
    
    # 2. Time warping - 시간 축 스케일링
    for scale in [0.85, 0.95, 1.05, 1.15]:
        warped_length = int(seq_length * scale)
        warped_sequence = np.zeros_like(sequence)
        
        for feature in range(sequence.shape[1]):
            feature_data = sequence[:, feature]
            warped_feature = np.interp(
                np.linspace(0, seq_length-1, warped_length),
                np.arange(seq_length),
                feature_data
            )
            
            if warped_length < seq_length:
                warped_sequence[:warped_length, feature] = warped_feature
            else:
                warped_sequence[:, feature] = warped_feature[:seq_length]
                
        augmented_sequences.append(warped_sequence)
    
    # 3. Random time shift
    for shift_factor in [-0.15, -0.05, 0.05, 0.15]:
        shift = int(seq_length * shift_factor)
        shifted = np.roll(sequence, shift, axis=0)
        augmented_sequences.append(shifted)
    
    return augmented_sequences

# 학습 파라미터 조정
training_params = {
    'epochs': 200,  # 에포크 수 증가
    'batch_size': 32,  # 배치 사이즈 증가
    'callbacks': [
        EarlyStopping(
            monitor='val_loss',
            patience=25,  # patience 증가
            restore_best_weights=True,
            verbose=1
        ),
        ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.3,  # learning rate 감소 비율 조정
            patience=10,
            min_lr=0.00001,
            verbose=1
        )
    ]
}

def load_and_prepare_data(templates_path):
    """템플릿 데이터 로드 및 전처리 (개선된 데이터 증강 포함)"""
    with open(templates_path, 'r') as f:
        templates = json.load(f)
    
    X = []
    y = []
    phase_counts = {phase: 0 for phase in ExercisePhase}
    
    # 새로운 구조로 변환: exercises 배열 사용
    exercises = []
    for exercise_name, exercise_data in templates.items():
        exercises.append({
            "name": exercise_name,
            "phase_templates": exercise_data["phase_templates"]
        })
    
    # 최대 시퀀스 길이와 특성 차원 찾기
    max_seq_length = 0
    feature_dim = 0
    
    for exercise in exercises:
        for phase_sequence in exercise['phase_templates'].values():
            sequence_array = np.array(phase_sequence)
            max_seq_length = max(max_seq_length, len(phase_sequence))
            feature_dim = max(feature_dim, sequence_array.shape[1])
    
    print(f"Max sequence length: {max_seq_length}")
    print(f"Feature dimension: {feature_dim}")
    
    # 데이터 준비 및 증강
    for exercise in exercises:
        for phase_name, phase_sequence in exercise['phase_templates'].items():
            sequence_array = np.array(phase_sequence)
            
            # 패딩 적용
            padded_sequence = np.zeros((max_seq_length, feature_dim))
            padded_sequence[:sequence_array.shape[0], :sequence_array.shape[1]] = sequence_array
            
            # 원본 데이터 추가
            X.append(padded_sequence)
            phase_index = list(ExercisePhase).index(ExercisePhase[phase_name.upper()])
            y.append(phase_index)
            phase_counts[ExercisePhase[phase_name.upper()]] += 1
            
            # 데이터 증강 적용
            augmented_sequences = augment_sequence(padded_sequence)
            for aug_seq in augmented_sequences:
                X.append(aug_seq)
                y.append(phase_index)
                phase_counts[ExercisePhase[phase_name.upper()]] += 1
    
    X = np.array(X)
    y = to_categorical(y, num_classes=len(ExercisePhase))
    
    print("\nPhase distribution after augmentation:")
    for phase, count in phase_counts.items():
        print(f"{phase.value}: {count} sequences")
    
    return X, y

if __name__ == "__main__":
    # 데이터 로드
    templates_path = Path("data") / "truth_values" / "exercise_templates.json"
    X, y = load_and_prepare_data(templates_path)
    
    # Train/Validation/Test 분할
    X_train, X_temp, y_train, y_temp = train_test_split(X, y, test_size=0.3, random_state=42)
    X_val, X_test, y_val, y_test = train_test_split(X_temp, y_temp, test_size=0.5, random_state=42)
    
    print(f"\nData split sizes:")
    print(f"Training: {X_train.shape[0]} samples")
    print(f"Validation: {X_val.shape[0]} samples")
    print(f"Test: {X_test.shape[0]} samples")
    
    # 모델 생성
    input_shape = (X.shape[1], X.shape[2])
    model = create_1d_cnn_model(input_shape, len(ExercisePhase))
    model.summary()
    
    # 학습
    history = model.fit(
        X_train, y_train,
        validation_data=(X_val, y_val),
        epochs=150,
        batch_size=16,
        callbacks=[
            EarlyStopping(
                monitor='val_loss',
                patience=20,
                restore_best_weights=True,
                verbose=1
            ),
            ReduceLROnPlateau(
                monitor='val_loss',
                factor=0.2,
                patience=8,
                min_lr=0.000001,
                verbose=1
            )
        ],
        verbose=1
    )
    
    # 테스트 세트에서 평가
    test_loss, test_accuracy = model.evaluate(X_test, y_test, verbose=0)
    print(f"\nTest Results:")
    print(f"Test accuracy: {test_accuracy:.4f}")
    
    # 모델 저장
    model_save_path = Path("data") / "truth_values" / "exercise_phase_classifier.h5"
    model.save(model_save_path)
    print(f"\nModel saved to: {model_save_path.absolute()}")
    
    # 최종 학습 결과
    print("\nTraining Results:")
    print(f"Final training accuracy: {history.history['accuracy'][-1]:.4f}")
    print(f"Final validation accuracy: {history.history['val_accuracy'][-1]:.4f}")