#(define (tie::tab-clear-tied-fret-numbers grob)
   (let* ((tied-fret-nr (ly:spanner-bound grob RIGHT)))
      (ly:grob-set-property! tied-fret-nr 'transparent #t)))

\version "2.14.0"
\paper {
   indent = #0
   print-all-headers = ##t
   ragged-right = ##f
   ragged-bottom = ##t
}
\layout {
   \context { \Score
      \override MetronomeMark #'padding = #'5
   }
   \context { \Staff
      \override TimeSignature #'style = #'numbered
      \override StringNumber #'transparent = ##t
   }
   \context { \TabStaff
      \override TimeSignature #'style = #'numbered
      \override Stem #'transparent = ##t
      \override Beam #'transparent = ##t
      \override Tie  #'after-line-breaking = #tie::tab-clear-tied-fret-numbers
   }
   \context { \TabVoice
      \override Tie #'stencil = ##f
   }
   \context { \StaffGroup
      \consists "Instrument_name_engraver"
   }
}
TrackAVoiceAMusic = #(define-music-function (parser location inTab) (boolean?)
#{
   \tempo 4=100
   \clef #(if inTab "tab" "bass_8")
   \key g \major
   \time 4/4
   \oneVoice
   <g'\3>4 <b'\3>4  \ottava #1 <d''\2>2 \ottava #0 
    \ottava #1 <e''\2>1 \ottava #0 
   \tempo 4=120
   \time 3/4
    \ottava #1 <d''\2>2. \ottava #0 
   \bar "|."
   \pageBreak
#})
TrackAVoiceBMusic = #(define-music-function (parser location inTab) (boolean?)
#{
#})
TrackALyrics = \lyricmode {
   \set ignoreMelismata = ##t
   
   \unset ignoreMelismata
}
TrackAStaff = \new Staff <<
   \context Voice = "TrackAVoiceAMusic" {
      \TrackAVoiceAMusic ##f
   }
   \context Voice = "TrackAVoiceBMusic" {
      \TrackAVoiceBMusic ##f
   }
>>
TrackATabStaff = \new TabStaff \with { stringTunings = #`( ,(ly:make-pitch 2 0 NATURAL) ,(ly:make-pitch 1 0 NATURAL) ,(ly:make-pitch 0 0 NATURAL) ,(ly:make-pitch -1 0 NATURAL) ,(ly:make-pitch -2 0 NATURAL) ,(ly:make-pitch -3 0 NATURAL) ,(ly:make-pitch -4 0 NATURAL) ) } <<
   \context TabVoice = "TrackAVoiceAMusic" {
      \removeWithTag #'chords
      \removeWithTag #'texts
      \TrackAVoiceAMusic ##t
   }
   \context TabVoice = "TrackAVoiceBMusic" {
      \removeWithTag #'chords
      \removeWithTag #'texts
      \TrackAVoiceBMusic ##t
   }
>>
TrackAStaffGroup = \new StaffGroup <<
   \TrackAStaff
   \TrackATabStaff
>>
TrackBVoiceAMusic = #(define-music-function (parser location inTab) (boolean?)
#{
   \tempo 4=100
   \clef #(if inTab "tab" "bass_8")
   \key g \major
   \time 4/4
   \oneVoice
   <b\4 g\5 g,\6 >1 
   <g\4 e,\5 >1 
   \tempo 4=120
   \time 3/4
   <fis,\5>2. 
   \bar "|."
   \pageBreak
#})
TrackBVoiceBMusic = #(define-music-function (parser location inTab) (boolean?)
#{
#})
TrackBLyrics = \lyricmode {
   \set ignoreMelismata = ##t
   
   \unset ignoreMelismata
}
TrackBStaff = \new Staff <<
   \context Voice = "TrackBVoiceAMusic" {
      \TrackBVoiceAMusic ##f
   }
   \context Voice = "TrackBVoiceBMusic" {
      \TrackBVoiceBMusic ##f
   }
>>
TrackBTabStaff = \new TabStaff \with { stringTunings = #`( ,(ly:make-pitch 2 0 NATURAL) ,(ly:make-pitch 1 0 NATURAL) ,(ly:make-pitch 0 0 NATURAL) ,(ly:make-pitch -1 0 NATURAL) ,(ly:make-pitch -2 0 NATURAL) ,(ly:make-pitch -3 0 NATURAL) ,(ly:make-pitch -4 0 NATURAL) ) } <<
   \context TabVoice = "TrackBVoiceAMusic" {
      \removeWithTag #'chords
      \removeWithTag #'texts
      \TrackBVoiceAMusic ##t
   }
   \context TabVoice = "TrackBVoiceBMusic" {
      \removeWithTag #'chords
      \removeWithTag #'texts
      \TrackBVoiceBMusic ##t
   }
>>
TrackBStaffGroup = \new StaffGroup <<
   \TrackBStaff
   \TrackBTabStaff
>>
TrackCVoiceAMusic = #(define-music-function (parser location inTab) (boolean?)
#{
   \tempo 4=100
   \clef #(if inTab "tab" "treble_8")
   \key c \major
   \time 4/4
   \oneVoice
   <fis,\1 c,~\2 >8 <fis,\1 c,\2 >8 <fis,\1 d,~\2 >8 <d,\2>8 <c,\1>4 <d,\1>4 
   r1 
   \tempo 4=120
   \time 3/4
   r2. 
   \bar "|."
   \pageBreak
#})
TrackCVoiceBMusic = #(define-music-function (parser location inTab) (boolean?)
#{
#})
TrackCLyrics = \lyricmode {
   \set ignoreMelismata = ##t
   
   \unset ignoreMelismata
}
TrackCStaff = \new Staff <<
   \context Voice = "TrackCVoiceAMusic" {
      \TrackCVoiceAMusic ##f
   }
   \context Voice = "TrackCVoiceBMusic" {
      \TrackCVoiceBMusic ##f
   }
>>
TrackCTabStaff = \new TabStaff \with { stringTunings = #`( ,(ly:make-pitch -5 0 NATURAL) ,(ly:make-pitch -5 0 NATURAL) ,(ly:make-pitch -5 0 NATURAL) ,(ly:make-pitch -5 0 NATURAL) ,(ly:make-pitch -5 0 NATURAL) ,(ly:make-pitch -5 0 NATURAL) ,(ly:make-pitch -5 0 NATURAL) ) } <<
   \context TabVoice = "TrackCVoiceAMusic" {
      \removeWithTag #'chords
      \removeWithTag #'texts
      \TrackCVoiceAMusic ##t
   }
   \context TabVoice = "TrackCVoiceBMusic" {
      \removeWithTag #'chords
      \removeWithTag #'texts
      \TrackCVoiceBMusic ##t
   }
>>
TrackCStaffGroup = \new StaffGroup <<
   \TrackCStaff
   \TrackCTabStaff
>>
\score {
   \TrackAStaffGroup
   \header {
      title = "Fixture Band" 
      composer = "" 
      instrument = "Voice" 
   }
}
\score {
   \TrackBStaffGroup
   \header {
      title = "Fixture Band" 
      composer = "" 
      instrument = "Piano" 
   }
}
\score {
   \TrackCStaffGroup
   \header {
      title = "Fixture Band" 
      composer = "" 
      instrument = "Drums" 
   }
}
