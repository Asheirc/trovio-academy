"use client";

import { submitQuiz, submitAssignment } from "../actions";

type Option={id:string;label:string};
type Question={id:string;prompt:string;marks:number;assessment_options:Option[]};

export function QuizForm({courseId,assessmentId,questions}:{courseId:string;assessmentId:string;questions:Question[]}) {
  return <form action={submitQuiz} style={{display:"grid",gap:18,marginTop:24}}>
    <input type="hidden" name="course_id" value={courseId}/><input type="hidden" name="assessment_id" value={assessmentId}/>
    {questions.map((question,index)=><fieldset key={question.id} style={{border:"1px solid #e2e8e1",borderRadius:14,padding:20}}>
      <legend style={{fontWeight:700,padding:"0 8px"}}>Question {index+1} · {question.marks} {question.marks===1?"mark":"marks"}</legend>
      <p style={{lineHeight:1.7,marginBottom:16}}>{question.prompt}</p>
      <div style={{display:"grid",gap:12}}>
        {question.assessment_options.map((option,optionIndex)=><label key={option.id} style={{display:"flex",gap:10,alignItems:"center",padding:12,border:"1px solid #edf0ec",borderRadius:9,cursor:"pointer"}}>
          <input type="radio" name={`answer_${question.id}`} value={option.id}/>
          <span>{String.fromCharCode(65+optionIndex)}. {option.label}</span>
        </label>)}
      </div>
    </fieldset>)}
    <button className="button button-green" type="submit">Submit answers & view result ↗</button>
    <p style={{fontSize:12,color:"#68756d"}}>You may retake this quiz if you score below 60%. A certificate is issued only after you pass.</p>
  </form>;
}

export function AssignmentForm({courseId,assessmentId}:{courseId:string;assessmentId:string}) {
  return <form action={submitAssignment} style={{display:"grid",gap:16,marginTop:24}}>
    <input type="hidden" name="course_id" value={courseId}/><input type="hidden" name="assessment_id" value={assessmentId}/>
    <label style={{display:"grid",gap:8,fontWeight:600}}>Your written answer<textarea name="submission_text" rows={7} maxLength={12000} placeholder="Write your assignment here..." style={{width:"100%",padding:14,border:"1px solid #dce4dc",borderRadius:10,font: "inherit"}}/></label>
    <label style={{display:"grid",gap:8,fontWeight:600}}>Or link to your work (Google Drive, document, project)<input name="submission_url" type="url" placeholder="https://..." style={{width:"100%",padding:14,border:"1px solid #dce4dc",borderRadius:10,font: "inherit"}}/></label>
    <button className="button button-green" type="submit">Submit assignment ↗</button>
  </form>;
}
