CREATE DATABASE IF NOT EXISTS kayttajat;
USE kayttajat;


CREATE TABLE asiakkaat (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nimi VARCHAR(100) NOT NULL,
    sahkoposti VARCHAR(100),
    luotu TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    salasana VARCHAR(255) NOT NULL,
);
INSERT INTO asiakkaat (nimi, sahkoposti) VALUES
('Maija Meikäläinen', 'maija@example.com'),
('Kalle Virtanen', 'kalle@example.com'),
('Mikko Mäkinen', 'Mikko@example.com');

