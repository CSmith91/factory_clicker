import React from "react";
import { useSelector } from "react-redux";

const Messages = () => {
    // Read alerts from the store directly, rather than expecting a prop from App.js
    const messages = useSelector(state => state.notifications.messages);

    return (
        <div className="messages">
          {messages.length > 0 ? (
            <ul style={{textAlign: 'center'}}>
            {messages.map((message) => (
                <li key={message.id} style={{ listStyle: "none", marginBottom: "15px", paddingRight: '35px'}}>{message.text}</li>
            ))}
            </ul>
            ) : (
            <></>
          )}
        </div>
      );
}

export default Messages
