***	Variables Publicas
*PUBLIC salir, enejecucio

*DEFINICION DE LA PANTALLA PRINCIPAL
**
***
_SCREEN.caption="SISTEMA PARA LABORATORIOS CLINICOS"
_SCREEN.windowstate=2
_SCREEN.Closable= .F.
_SCREEN.MaxButton= .F. 
_SCREEN.MinButton= .F. 
_SCREEN.FontName="Tahoma"
_SCREEN.Picture= 'C:\APLIOCON\IMAGENES\SLOGAN_SACIPELAC.JPG' 
_SCREEN.Icon='C:\APLIOCON\IMAGENES\SWIRL00F.ICO'
***
**
*DEFINICION DEL AMBIENTE
**
***
Set Sysmenu off
SET CONFIRM OFF 
Set Century on
Set brStatus off
Set talk off
SET CURSOR ON 
Set date TO British
SET DEVICE TO screen
SET DEFAULT TO \Apliocon\
SET EXCLUSIVE off
SET REFRESH TO 60
SET MULTILOCKS ON
SET REPROCESS TO AUTOMATIC
Set step off
Set echo off
Set bell off
SET STATUS BAR ON 
SET SAFETY OFF 
SET SCOREBOARD ON
*ON SHUTDOWN do salir
***
**
*CREANDO EL ACCESO DIRECTO ESCRITORIO
**
***
oWsh=CREATEOBJECT("wscript.shell")
cDeskPath=oWsh.SpecialFolders("desktop")
oShort=oWsh.CreateShortcut(cDeskPath+"\Sacipelac.LNK")
oShort.TargetPath=ALLTRIM(SYS(5))+"\Apliocon\Proyecto\ocon_representaciones.EXE"
oShort.WorkingDirectory=ALLTRIM(SYS(5))+"\Apliocon"
oShort.Save
***
**
*CREANDO EL ACCESO DIRECTO MENU INICIO
**
***
oWsh=CREATEOBJECT("wscript.shell")
cDeskPath=oWsh.SpecialFolders("startmenu")
oShort=oWsh.CreateShortCut(cDeskPath+"\Sacipelac.LNK")
oShort.TargetPath=ALLTRIM(SYS(5))+"\Apliocon\Proyecto\ocon_representaciones.EXE"
oShort.WorkingDirectory=ALLTRIM(SYS(5))+"\Apliocon"
oShort.Save
***
**
*OCULTANDO BARRAS DE HERRAMIENTAS
**
***
IF WVISIBLE('Standard') OR WEXIST('Standard') THEN 
	HIDE WINDOW('Standard')
ENDIF
IF WVISIBLE('Form Designer') OR WEXIST('Form Designer') THEN 
	HIDE WINDOW('Form Designer')
ENDIF
IF WVISIBLE('Form Controls') OR WEXIST('Form Controls') THEN 
	HIDE WINDOW('Form Controls')
ENDIF
IF WVISIBLE('Properties') OR WEXIST('Properties') THEN 
	HIDE WINDOW('Properties')
ENDIF
HIDE WINDOW ALL

DO FORM "c:\Apliocon\Formularios\Validar.scx"
READ EVENTS 
RETURN 
***
**
*
*STORE .F. to salir
*enejecucio=0
*PROCEDURE salir
*	Close database 
*	Close all
*	Clear Events
*	Quit
*ENDPROC

