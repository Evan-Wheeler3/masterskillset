// Each entry: [question, answer, what to say afterwards]. Answers are whole numbers from 2 to 99,999.
// DAILY is read five at a time: lines 1-5 are puzzle 1, lines 6-10 are puzzle 2, and so on. Add new ones at the end;
// reordering changes puzzles people have already played. When the list runs out it starts again.
const DAILY = [
["How many hearts does an octopus have?", 3, "Two for the gills, one for everything else."],
["How many dots are on a pair of dice?", 42, "21 on each."],
["How many bones are in one human hand?", 27, "Eight of them are in the wrist."],
["How many years did the Hundred Years' War last?", 116, "1337 to 1453, with breaks."],
["How many steps go to the top of the Eiffel Tower?", 1665, "Visitors can only climb part of the way."],

["How many compartments does a cow's stomach have?", 4, "Rumen, reticulum, omasum, abomasum."],
["How many keys are on a full-size piano?", 88, "52 white, 36 black."],
["How many countries are in Africa? (UN members)", 54, "More than any other continent."],
["How many squares of any size are on a chessboard?", 204, "64 small ones, then 2 by 2s, 3 by 3s and so on."],
["How many metres tall is Mount Everest?", 8849, "Measured again in 2020."],

["How many bones are in a giraffe's neck?", 7, "The same as yours. Theirs are just huge."],
["How many tiles are in an English Scrabble set?", 100, "Two of them are blank."],
["How many time zones does Russia have?", 11, "China, nearly as wide, uses one."],
["How many rooms are in the White House?", 132, "35 of them are bathrooms."],
["How many kilometres long is the Great Wall of China?", 21196, "Counting every branch, in the official 2012 survey."],

["How many eyelids does a camel have on each eye?", 3, "The third one wipes away sand."],
["How many elements are on the periodic table?", 118, "The last four got names in 2016."],
["How many bones are in an adult human body?", 206, "Babies start with far more. They fuse."],
["How many full years was Elizabeth II queen?", 70, "1952 to 2022."],
["How many feet are in a mile?", 5280, "Blame the furlong."],

["How many stripes are on the US flag?", 13, "One for each original colony."],
["How many sides does a stop sign have?", 8, "An octagon, readable even from behind."],
["How many chromosomes does a dog have?", 78, "You have 46."],
["How many episodes of Friends are there?", 236, "Ten seasons."],
["How many metres tall is the Burj Khalifa?", 828, "The tallest building since 2010."],

["How many legs does a lobster have, claws included?", 10, "That makes it a decapod."],
["How many stars are on the EU flag?", 12, "It never matched the number of members."],
["How many lifeboats did the Titanic carry?", 20, "Enough for about half the people aboard."],
["How many episodes of the US Office are there?", 201, "Nine seasons."],
["How many kilometres long is the Nile?", 6650, "The usual figure. Geographers still argue."],

["How many pockets are on an American roulette wheel?", 38, "1 to 36, plus 0 and 00."],
["How many strings does a concert harp have?", 47, "And seven pedals."],
["How many Earth days does Mercury's year last?", 88, "The shortest year of any planet."],
["How many floors does the Empire State Building have?", 102, "Built in just over a year."],
["How many words are in the Gettysburg Address?", 272, "In the best-known copy. It took about two minutes."],

["How many presidents are on Mount Rushmore?", 4, "Washington, Jefferson, Roosevelt, Lincoln."],
["How many teeth does a full adult mouth have?", 32, "Wisdom teeth included."],
["How many countries are in South America?", 12, "French Guiana is part of France."],
["How many sonnets are in Shakespeare's collection?", 154, "Published in 1609."],
["How many kilometres wide is the Moon?", 3474, "Narrower than Australia."],

["How many eyes does a honeybee have?", 5, "Two big ones, three tiny ones on top."],
["How many countries border China?", 14, "Tied with Russia for the most."],
["How many letters are in the Greek alphabet?", 24, "Alpha to omega."],
["How many countries are in the United Nations?", 193, "South Sudan was the latest, in 2011."],
["How many miles long is the Grand Canyon?", 277, "Measured along the river."],

["How many countries border Germany?", 9, "Denmark is the only one to the north."],
["What's the most you can score with three darts?", 180, "Three triple twenties."],
["How many numbered symphonies did Haydn write?", 104, "Beethoven stopped at nine."],
["How many seconds does sunlight take to reach Earth?", 499, "About 8 minutes 19 seconds."],
["How many metres long is the Golden Gate Bridge?", 2737, "Including the approaches."],

["How many people have walked on the Moon in the Apollo missions?", 12, "Six landings, two people each."],
["How many Oscars did Titanic win?", 11, "Tied for the record."],
["How many dominoes are in a double-six set?", 28, "Every pair from 0 to 6."],
["How many spaces are around a Monopoly board?", 40, "Ten a side."],
["How many metres does sound travel in one second?", 343, "In air at 20 °C."],

["How many wives did Henry VIII have?", 6, "Two were beheaded."],
["What's the score of a perfect game of bowling?", 300, "Twelve strikes in a row."],
["How many Earth days does Venus take to spin once?", 243, "Longer than its year."],
["How many million kilometres away is the Sun?", 150, "To the nearest million, on average."],
["How many feet tall is the Statue of Liberty, base included?", 305, "Ground to torch."],

["How many arms and tentacles does a squid have in total?", 10, "Eight arms, two tentacles."],
["How many black keys are on a full-size piano?", 36, "In groups of two and three."],
["How many countries are in the European Union?", 27, "28 until the UK left."],
["How many squares are on a Scrabble board?", 225, "15 by 15."],
["How many metres down is the wreck of the Titanic?", 3800, "Roughly. It was found in 1985."],

["How many spikes are on the Statue of Liberty's crown?", 7, "Each one is up to 9 feet long."],
["How many special wards does Tokyo have?", 23, "Each has its own mayor."],
["How many years was the Eiffel Tower the world's tallest structure?", 41, "1889 to 1930."],
["How many Pokémon were in the original Pokédex?", 151, "Mew was number 151."],
["How many yards are in a mile?", 1760, "Four laps of an old 440-yard track."],

["How many chambers does a frog's heart have?", 3, "You have four."],
["How many Harry Potter films are there?", 8, "The last book was split in two."],
["How many coloured squares are on a Rubik's Cube?", 54, "Nine on each of six faces."],
["How many episodes of Game of Thrones are there?", 73, "Eight seasons."],
["How many metres tall is Angel Falls?", 979, "The highest waterfall on land."],

["How many pairs of ribs do people usually have?", 12, "A few people have an extra one."],
["How many cards are in a tarot deck?", 78, "22 major, 56 minor."],
["How many theses did Martin Luther write in 1517?", 95, "The start of the Reformation."],
["How many counties does Texas have?", 254, "The most of any state."],
["How many metres deep is Lake Baikal?", 1642, "The deepest lake there is."],

["How many provinces does Canada have?", 10, "Plus three territories."],
["How many players are on a rugby union team?", 15, "Rugby league has 13."],
["How many chromosomes are in a human cell?", 46, "A potato has 48."],
["How many dots are in the first maze of Pac-Man?", 244, "240 small, 4 big."],
["How many metres tall is the Eiffel Tower?", 330, "A new antenna added six in 2022."],

["How many lines does the London Underground have?", 11, "The Overground is counted separately."],
["How many claws does a typical cat have?", 18, "Five on each front paw, four on each back."],
["How many books are in the King James Bible?", 66, "39 in the Old Testament, 27 in the New."],
["How many kilometres long is the Panama Canal?", 82, "It saves a trip around a continent."],
["How many minutes are in a week?", 10080, "You spent one of them here."],

["How many US states touch the Mississippi River?", 10, "Minnesota to Louisiana."],
["How many white hexagons are on a classic football?", 20, "Plus 12 black pentagons."],
["How many years did Nelson Mandela spend in prison?", 27, "Four years later he was president."],
["How many kilometres up does space begin?", 100, "By the usual definition, the Kármán line."],
["How many metres tall is Mount Fuji?", 3776, "Japan's highest mountain."],

["How many legs does a woodlouse have?", 14, "It's a crustacean, not an insect."],
["How many blocks are in a Jenga tower?", 54, "18 layers of three."],
["How many years passed between the first plane flight and the Moon landing?", 66, "1903 to 1969."],
["What do all the numbers on a roulette wheel add up to?", 666, "1 to 36. Really."],
["How many steps is the race up the Empire State Building?", 1576, "The record is under ten minutes."],
];

// Easy ones for practice, so that practising never spoils a daily puzzle.
const PRACTICE = [
["How many legs does a ladybird have?", 6, "Like every insect."],
["How many letters are in the English alphabet?", 26, "You knew that. Did you stop in time?"],
["How many cards are in a deck, without jokers?", 52, "Four suits of 13."],
["How many states are in the US?", 50, "Hawaii was the last to join, in 1959."],
["How many days are in a leap year?", 366, "The next is 2028."],
["At how many degrees Fahrenheit does water boil?", 212, "At sea level."],
["How many minutes are in a day?", 1440, "24 times 60."],
["How many carats is pure gold?", 24, "18 carat is three quarters gold."],
["How many seconds are in an hour?", 3600, "60 times 60."],
["How many strings does a standard guitar have?", 6, "E, A, D, G, B, E."],
["How many degrees are in a circle?", 360, "Thank the Babylonians."],
["How many pieces does a chess game start with?", 32, "16 each."],
["How many years are in a millennium?", 1000, "Ten centuries."],
["How many hours are in a week?", 168, "Seven days of 24."],
["How many metres are in a marathon?", 42195, "26.2 miles."],
];
