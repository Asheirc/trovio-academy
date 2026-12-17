"use client";

import { useState } from "react";
import { createAssessment } from "./actions";

type Question = { prompt: string; options: string[]; correct: number; marks: number };
const blankQuestion = (): Question => ({ prompt: "", options: ["","","",""], correct: 0, marks: 1 });

export default function AssessmentCreator({ courseId }: { courseId: string }) {
  const [kind, setKind] = useState<"quiz"|"assignment">("quiz");
  const [questions, setQuestions] = useState<Question[]>([blankQuestion()]);
  function updateQuestion(index: number, patch: Partial<Question>) {
    setQuestions((current) => current.map((question, i) => i === index ? { ...question, ...patch } : question));
  }
  function updateOption(qIndex: number, optionIndex: number, value: string) {
    setQuestions((current) => current.map((question, i) => i === qIndex
      ? { ...question, options: question.options.map((option, j) => j === optionIndex ? value : option) }
      : question));
  }
  return (
    <form action={createAssessment}>
      <input type="hidden" name="course_id" value={courseId}/>
      <div className="admin-form-grid">
        <label className="admin-field admin-field-wide"><span>Assessment title *</span><input name="title" required maxLength={160} placeholder="e.g. E-commerce Fundamentals – Quiz 1"/></label>
        <label className="admin-field"><span>Assessment type</span><select name="kind" value={kind} onChange={(event) => setKind(event.target.value as "quiz"|"assignment")}><option value="quiz">MCQ Quiz / Exam</option><option value="assignment">Assignment</option></select></label>
        <label className="admin-field"><span>Due date (optional)</span><input name="due_at" type="datetime-local"/></label>{kind === "assignment" ? <label className="admin-field"><span>Maximum marks *</span><input name="total_marks" type="number" min="1" max="10000" defaultValue="100" required/></label> : null}
        <label className="admin-field admin-field-wide"><span>Instructions</span><textarea name="instructions" rows={3} placeholder="Explain what students need to do..."/></label>
      </div>
      {kind === "quiz" ? (
        <div style={{ marginTop: 24 }}>
          <div className="admin-list-heading"><h3>Questions</h3><span>{questions.length} / 10</span></div>
          {questions.map((question, index) => (
            <div key={index} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 18, marginTop: 14 }}>
              <div className="admin-list-heading"><strong>Question {index + 1}</strong><label className="admin-field" style={{ maxWidth: 120 }}><span>Marks</span><input type="number" min="1" max="100" value={question.marks} onChange={(event) => updateQuestion(index,{marks:Number(event.target.value)})}/></label></div>
              <label className="admin-field admin-field-wide"><span>Question text *</span><textarea name="question_prompt" required rows={2} maxLength={1000} value={question.prompt} onChange={(event) => updateQuestion(index,{prompt:event.target.value})} placeholder="Enter the question"/></label>
              <div className="admin-form-grid" style={{ marginTop: 12 }}>
                {question.options.map((option, optionIndex) => (
                  <label className="admin-field" key={optionIndex}><span>Option {String.fromCharCode(65+optionIndex)} *</span><input name={`question_${index}_option_${optionIndex}`} required maxLength={300} value={option} onChange={(event) => updateOption(index,optionIndex,event.target.value)} placeholder={`Answer option ${optionIndex+1}`}/></label>
                ))}
              </div>
              <div className="admin-form-grid" style={{ marginTop: 12 }}>
                <label className="admin-field"><span>Correct answer</span><select name={`question_${index}_correct`} value={question.correct} onChange={(event) => updateQuestion(index,{correct:Number(event.target.value)})}><option value={0}>Option A</option><option value={1}>Option B</option><option value={2}>Option C</option><option value={3}>Option D</option></select></label>
                {questions.length > 1 ? <div style={{ display:"flex",alignItems:"end" }}><button className="text-link" type="button" onClick={() => setQuestions((current)=>current.filter((_,i)=>i!==index))}>Remove question</button></div> : null}
              </div>
            </div>
          ))}
          <button className="button button-primary" type="button" disabled={questions.length>=10} onClick={()=>setQuestions((current)=>[...current,blankQuestion()])} style={{ marginTop:14 }}>＋ Add question</button>
        </div>
      ) : (
        <p style={{ marginTop: 18, color:"var(--muted)", lineHeight:1.7 }}>Students can submit written answers and/or a link to their work. You can review submissions and award marks from this page.</p>
      )}
      <div className="admin-form-footer"><p>New assessments are saved as drafts. Publish them when ready for students.</p><button className="button button-green" type="submit">Create {kind === "quiz" ? "quiz" : "assignment"} ↗</button></div>
    </form>
  );
}
