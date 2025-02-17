import './RankingPage.css';
import BackButton from '../../commons/button/BackButton';
import { useState, useEffect } from 'react';
import { getDamageRanking, getMultiWinRanking } from '../../commons/api/api';

const RankingPage = () => {
  const [challengeRanking, setChallengeRanking] = useState([]);
  const [multiplayerRanking, setMultiplayerRanking] = useState([]);
  const [challengePage, setChallengePage] = useState(0);
  const [multiplayerPage, setMultiplayerPage] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchRankings = async () => {
      try {
        const [damageData, multiWinData] = await Promise.all([
          getDamageRanking(),
          getMultiWinRanking()
        ]);

        console.log("✅ API 응답 - 데미지 랭킹:", damageData);
        console.log("✅ API 응답 - 멀티 승리 랭킹:", multiWinData);

        if (!damageData || damageData.length === 0) {
          console.warn("⚠ 데미지 랭킹 데이터 없음!");
        }
        if (!multiWinData || multiWinData.length === 0) {
          console.warn("⚠ 멀티 승리 랭킹 데이터 없음!");
        }

        setChallengeRanking(
          damageData.map((player, index) => ({
            rank: index + 1,
            name: player.nickname,
            score: player.damage_sum || 0
          }))
        );

        setMultiplayerRanking(
          multiWinData.map((player, index) => ({
            rank: index + 1,
            name: player.nickname,
            wins: player.multi_win || 0
          }))
        );
        
      } catch (error) {
        console.error("❌ 랭킹 데이터 로딩 실패:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchRankings();
  }, []);

  // 한 페이지당 나오는 랭킹 개수
  const itemsPerPage = 5;

  // 전체 페이지 개수
  const challengeTotalPages = Math.ceil(challengeRanking.length / itemsPerPage);
  const multiplayerTotalPages = Math.ceil(multiplayerRanking.length / itemsPerPage);

  // 페이지에 보여지는 랭킹 인덱스
  const challengeDisplayed = challengeRanking.slice(
    challengePage * itemsPerPage,
    (challengePage + 1) * itemsPerPage
  );

  const multiplayerDisplayed = multiplayerRanking.slice(
    multiplayerPage * itemsPerPage,
    (multiplayerPage + 1) * itemsPerPage
  );

  if (isLoading) {
    return <div className="rankingpage-container">로딩 중...</div>;
  }

  return (
    <div className="rankingpage-container">
      <BackButton locate="main" />
      <div className="ranking-title">
        <p>랭킹</p>
      </div>
      <div className="ranking-tables">
        {/* 챌린지 모드 랭킹 */}
        <div className="ranking-section">
          <h2>챌린지 모드</h2>
          <div className="podium-container">
            {challengeRanking.slice(0, 3).map((player, index) => {
              const order = [1, 0, 2]; // 2등, 1등, 3등 순서로 배치
              const position = order[index];
              const rankClass = `podium-${position === 1 ? '1st' : position === 0 ? '2nd' : '3rd'}`;
              
              return (
                <div key={player.rank} className="podium-item" style={{order: position}}>
                  <div className={`podium-bar ${rankClass}`}>
                    <div className="podium-rank">{player.rank}</div>
                    <div className="podium-name">{player.name}</div>
                    <div className="podium-score">{player.score?.toLocaleString()}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>닉네임</th>
                <th>누적 딜량</th>
              </tr>
            </thead>
            <tbody>
              {challengeDisplayed.length > 0 && challengeDisplayed.map((player) => (
                <tr key={player.rank}>
                  <td>{player.rank}</td>
                  <td>{player.name}</td>
                  <td>{player.score?.toLocaleString() || "0"}</td> {/* ✅ 안전하게 처리 */}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pagination">
            <button 
              onClick={() => setChallengePage((prev) => Math.max(prev - 1, 0))} 
              disabled={challengePage === 0}
            >
              ◀
            </button>
            <span>{challengePage + 1} / {challengeTotalPages}</span>
            <button 
              onClick={() => setChallengePage((prev) => Math.min(prev + 1, challengeTotalPages - 1))} 
              disabled={challengePage === challengeTotalPages - 1}
            >
              ▶
            </button>
          </div>
        </div>

        {/* 멀티 플레이 랭킹 */}
        <div className="ranking-section">
          <h2>멀티 플레이</h2>
          <div className="podium-container">
            {multiplayerRanking.slice(0, 3).map((player, index) => {
              const order = [1, 0, 2];
              const position = order[index];
              const rankClass = `podium-${position === 1 ? '1st' : position === 0 ? '2nd' : '3rd'}`;
              
              return (
                <div key={player.rank} className="podium-item" style={{order: position}}>
                  <div className={`podium-bar ${rankClass}`}>
                    <div className="podium-rank">{player.rank}</div>
                    <div className="podium-name">{player.name}</div>
                    <div className="podium-score">{player.wins?.toLocaleString()}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>닉네임</th>
                <th>승 수</th>
              </tr>
            </thead>
            <tbody>
              {multiplayerDisplayed.length > 0 && multiplayerDisplayed.map((player) => (
                <tr key={player.rank}>
                  <td>{player.rank}</td>
                  <td>{player.name}</td>
                  <td>{player.wins?.toLocaleString() || "0"}</td> {/* ✅ 안전하게 처리 */}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pagination">
            <button 
              onClick={() => setMultiplayerPage((prev) => Math.max(prev - 1, 0))} 
              disabled={multiplayerPage === 0}
            >
              ◀
            </button>
            <span>{multiplayerPage + 1} / {multiplayerTotalPages}</span>
            <button 
              onClick={() => setMultiplayerPage((prev) => Math.min(prev + 1, multiplayerTotalPages - 1))} 
              disabled={multiplayerPage === multiplayerTotalPages - 1}
            >
              ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RankingPage;
