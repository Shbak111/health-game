import './WhiteBackButton.css';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';

const WhiteBackButton = ({ locate }) => {
  const navigate = useNavigate()
  return (
    <button className="white-back-button" onClick={() => navigate(`/${locate}`)}>⟲</button>
  )
}

WhiteBackButton.propTypes = {
  locate: PropTypes.string
};

WhiteBackButton.defaultProps = {
  locate: ""
};


export default WhiteBackButton;